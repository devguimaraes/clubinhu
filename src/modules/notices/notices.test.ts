import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createDb, type Database } from "@/db";
import {
  createComment,
  createPost,
  deleteComment,
  toggleLike,
} from "@/modules/community";
import { createLive } from "@/modules/lives";
import { createTestD1, type TestD1Context } from "@/test/sqlite-d1";
import { minutes, seedMember, seedTopic, T0 } from "@/test/seed";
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
