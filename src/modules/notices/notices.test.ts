import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createDb, type Database } from "@/db";
import {
  createComment,
  createPost,
  deleteComment,
  deletePost,
  getPostById,
  listCommentTree,
  toggleLike,
  updateComment,
  updatePost,
} from "@/modules/community";
import { createLive } from "@/modules/lives";
import { createTestD1, type TestD1Context } from "@/test/sqlite-d1";
import { minutes, seedMember, seedTopic, T0 } from "@/test/seed";
import { deleteUserAccountLgpd, exportUserData } from "@/modules/compliance";
import { suggestMembers, upsertProfile } from "@/modules/identity";
import { InMemoryMediaStorage } from "@/lib/seams/media-storage";
import { suspensions } from "@/db/schema";
import { countNewNotices, listNotices, markNoticesSeen } from "./index";

describe("notices", () => {
  let ctx: TestD1Context;
  let db: Database;
  let postId: string;

  beforeEach(async () => {
    ctx = createTestD1();
    db = createDb(ctx.d1);
    await seedTopic(db);
    for (const id of ["ana", "bia", "caio", "duda"]) {
      await seedMember(db, id);
    }
    await seedMember(db, "chefe", { role: "admin" });
    postId = (
      await createPost(db, "ana", { topicId: "geral", body: "Oi" }, { now: T0 })
    ).id;
  });
  afterEach(() => ctx.close());

  const comment = (author: string, body: string, parent?: string, at = 1) =>
    createComment(
      db,
      author,
      { postId, body, parentCommentId: parent ?? null },
      { now: minutes(at) }
    );

  it("tells the post author and the comment author, but never yourself", async () => {
    const root = await comment("bia", "Boa");
    await comment("ana", "Valeu", root.id, 2);
    await comment("ana", "Falando sozinha", undefined, 3);

    expect(
      (await listNotices(db, "ana")).map((notice) => notice.kind)
    ).toEqual(["reply", "welcome"]);
    const [forBia] = await listNotices(db, "bia");
    expect(forBia).toMatchObject({
      kind: "reply",
      toComment: true,
      excerpt: "Valeu",
      isNew: true,
    });
  });

  it("drops the notice when the comment is deleted", async () => {
    const root = await comment("bia", "Ops");
    await deleteComment(db, { userId: "bia", role: "member" }, root.id);
    expect(await countNewNotices(db, "ana")).toBe(0);
  });

  it("groups likes by target with the latest two names", async () => {
    const like = (user: string, at: number) =>
      toggleLike(db, user, { targetType: "post", targetId: postId }, minutes(at));
    await like("ana", 1);
    await like("bia", 2);
    await like("caio", 3);
    await like("duda", 4);

    const likes = (await listNotices(db, "ana")).filter(
      (notice) => notice.kind === "like"
    );
    expect(likes).toHaveLength(1);
    expect(likes[0]).toMatchObject({ total: 3, target: "post", postId });
    expect(likes[0]?.kind === "like" && likes[0].actors.map((a) => a.id)).toEqual(
      ["duda", "caio"]
    );
  });

  const mentionsOf = async (userId: string) =>
    (await listNotices(db, userId)).filter((n) => n.kind === "mention");

  it("tells who was mentioned in a post or comment, except the author", async () => {
    const post = await createPost(
      db,
      "ana",
      { topicId: "geral", body: "Oi @bia, @ana e @ninguem" },
      { now: minutes(1) }
    );
    expect(post.mentions).toEqual([
      { written: "ana", handle: "ana" },
      { written: "bia", handle: "bia" },
    ]);
    await comment("bia", "Chama o @caio", undefined, 2);

    expect(await mentionsOf("bia")).toMatchObject([
      { postId: post.id, commentId: null, actor: { id: "ana" }, isNew: true },
    ]);
    expect(await mentionsOf("caio")).toMatchObject([
      { postId, excerpt: "Chama o @caio", actor: { id: "bia" } },
    ]);
    expect(await mentionsOf("ana")).toEqual([]);

    await deletePost(db, { userId: "ana", role: "member" }, post.id);
    expect(await mentionsOf("bia")).toEqual([]);
  });

  it("does not notify twice when the reply already does", async () => {
    const root = await comment("bia", "Boa, @ana");
    await comment("caio", "Verdade, @bia e @ana", root.id, 2);
    expect(await mentionsOf("bia")).toEqual([]);
    expect(await countNewNotices(db, "bia")).toBe(1);
    expect(await mentionsOf("ana")).toHaveLength(1);
    expect(await countNewNotices(db, "ana")).toBe(2);
  });

  it("follows edits without notifying the same person again", async () => {
    const note = await comment("bia", "@caio olha");
    await markNoticesSeen(db, "caio", minutes(2));
    await updateComment(db, "bia", note.id, { body: "@caio e @duda" }, minutes(3));
    expect(await countNewNotices(db, "caio")).toBe(0);
    expect(await countNewNotices(db, "duda")).toBe(1);
    await updateComment(db, "bia", note.id, { body: "@duda" }, minutes(4));
    expect(await mentionsOf("caio")).toEqual([]);
    await updatePost(db, "ana", postId, { body: "Oi @caio" }, {
      now: minutes(5),
    });
    expect(await countNewNotices(db, "caio")).toBe(1);
  });

  it("keeps old mentions pointing to the person after a handle change", async () => {
    await updatePost(db, "ana", postId, { body: "Oi @bia" }, {
      now: minutes(1),
    });
    await upsertProfile(db, "bia", {
      handle: "bia_nova",
      displayName: "Bia",
      niche: "creator",
    });
    expect((await getPostById(db, postId))?.mentions).toEqual([
      { written: "bia", handle: "bia_nova" },
    ]);
  });

  it("leaves suspended people out of mentions and suggestions", async () => {
    expect((await suggestMembers(db, "ana", "B")).map((m) => m.handle)).toEqual([
      "bia",
    ]);
    expect(await suggestMembers(db, "bia", "bia")).toEqual([]);
    expect(await suggestMembers(db, "ana", "%")).toEqual([]);
    await db.insert(suspensions).values({
      id: "s1",
      userId: "bia",
      suspendedByAdminId: "chefe",
      reason: "teste",
      active: true,
      createdAt: T0,
    });
    expect(await suggestMembers(db, "ana", "b")).toEqual([]);
    expect(
      (await updatePost(db, "ana", postId, { body: "Oi @bia" })).mentions
    ).toEqual([]);
  });

  it("exports mentions and removes them with the account", async () => {
    const note = await comment("bia", "@caio");
    await comment("duda", "Oi", note.id, 2);
    expect((await exportUserData(db, "caio"))?.mentions).toHaveLength(1);
    await deleteUserAccountLgpd(db, new InMemoryMediaStorage(), "bia");
    expect((await exportUserData(db, "caio"))?.mentions).toEqual([]);

    await comment("ana", "@caio", undefined, 3);
    await deleteUserAccountLgpd(db, new InMemoryMediaStorage(), "caio");
    expect(
      (await listCommentTree(db, postId)).flatMap((node) => node.mentions)
    ).toEqual([]);
  });

  it("splits new from seen and announces scheduled lives", async () => {
    await comment("bia", "Boa");
    await createLive(
      db,
      { userId: "chefe", role: "admin" },
      { title: "Como cobrar", guestName: "Lia", startsAt: minutes(600) },
      minutes(5)
    );
    expect(await countNewNotices(db, "ana")).toBe(2);
    await markNoticesSeen(db, "ana", minutes(3));
    expect(
      (await listNotices(db, "ana")).map((n) => [n.kind, n.isNew])
    ).toEqual([
      ["live", true],
      ["reply", false],
      ["welcome", false],
    ]);
    await markNoticesSeen(db, "ana", minutes(6));
    expect(await countNewNotices(db, "ana")).toBe(0);
  });
});
