import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createDb, type Database } from "@/db";
import { savedPosts, suspensions } from "@/db/schema";
import { createTestD1, type TestD1Context } from "@/test/sqlite-d1";
import { minutes, seedMember, seedTopic, T0 } from "@/test/seed";
import {
  createPost,
  deletePost,
  getPostById,
  listPostsByAuthor,
  listSavedPosts,
  setPostSaved,
} from "./index";

describe("saved posts", () => {
  let ctx: TestD1Context;
  let db: Database;

  beforeEach(async () => {
    ctx = createTestD1();
    db = createDb(ctx.d1);
    await seedTopic(db);
    await seedMember(db, "ana");
    await seedMember(db, "bia");
  });
  afterEach(() => ctx.close());

  const post = async (author: string, body: string, at = T0) =>
    (await createPost(db, author, { topicId: "geral", body }, { now: at })).id;

  it("keeps a private list, newest first, and is idempotent", async () => {
    const first = await post("bia", "um");
    const second = await post("bia", "dois");
    await setPostSaved(db, "ana", first, true, minutes(1));
    await setPostSaved(db, "ana", second, true, minutes(2));
    await setPostSaved(db, "ana", first, true, minutes(3));

    const page = await listSavedPosts(db, "ana");
    expect(page.items.map((item) => item.id)).toEqual([second, first]);
    expect(page.items[0]?.savedByViewer).toBe(true);
    expect((await getPostById(db, first, "bia"))?.savedByViewer).toBe(false);
    expect((await listSavedPosts(db, "bia")).items).toEqual([]);

    await setPostSaved(db, "ana", second, false);
    expect((await listSavedPosts(db, "ana")).items).toHaveLength(1);
  });

  it("refuses missing posts and hides deleted or suspended content", async () => {
    await expect(setPostSaved(db, "ana", "nada", true)).rejects.toThrow(
      "não encontrada"
    );
    const deleted = await post("bia", "some");
    await setPostSaved(db, "ana", deleted, true);
    await deletePost(db, { userId: "bia", role: "member" }, deleted);
    expect((await listSavedPosts(db, "ana")).items).toEqual([]);

    await setPostSaved(db, "ana", await post("bia", "fica"), true);
    await db.insert(suspensions).values({
      id: "s",
      userId: "bia",
      reason: "x",
      active: true,
      createdAt: T0,
    });
    expect((await listSavedPosts(db, "ana")).items).toEqual([]);
    expect(await db.select().from(savedPosts)).toHaveLength(2);
  });

  it("pages the posts of one author", async () => {
    for (let i = 0; i < 3; i += 1) {
      await post("ana", `p${i}`, minutes(i));
    }
    await post("bia", "outro");
    const page = await listPostsByAuthor(db, "ana", "bia", { limit: 2 });
    expect(page.items.map((item) => item.body)).toEqual(["p2", "p1"]);
    expect(page.hasMore).toBe(true);
    const rest = await listPostsByAuthor(db, "ana", "bia", {
      limit: 2,
      offset: 2,
    });
    expect(rest.items.map((item) => item.body)).toEqual(["p0"]);
    expect(rest.hasMore).toBe(false);
  });
});
