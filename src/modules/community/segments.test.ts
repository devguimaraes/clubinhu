import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createDb, type Database } from "@/db";
import type { Segment } from "@/db/constants";
import { exportUserData } from "@/modules/compliance";
import {
  type ProfileInput,
  searchDirectory,
  upsertProfile,
} from "@/modules/identity";
import { minutes, seedMember, seedTopic, T0 } from "@/test/seed";
import { createTestD1, type TestD1Context } from "@/test/sqlite-d1";
import {
  countNewPostsSince,
  createPost,
  type CreatePostInput,
  listFeedPosts,
  listProjects,
  updatePost,
} from "./index";

describe("segments", () => {
  let ctx: TestD1Context;
  let db: Database;
  let topicId: string;

  beforeEach(async () => {
    ctx = createTestD1();
    db = createDb(ctx.d1);
    topicId = await seedTopic(db);
    for (const id of ["ana", "bia"]) {
      await seedMember(db, id);
    }
  });
  afterEach(() => ctx.close());

  const publish = (
    minute: number,
    segment: Segment | undefined,
    extra: Partial<CreatePostInput> = {}
  ) =>
    createPost(
      db,
      "ana",
      { topicId, body: `Post ${minute}`, segment, ...extra },
      { now: minutes(minute) }
    );
  const profileOf = (id: string, segments?: ProfileInput["segments"]) =>
    upsertProfile(db, id, {
      handle: id,
      displayName: id.toUpperCase(),
      niche: "social_media",
      segments,
    });

  it("filters the timeline, page by page, and the new posts count", async () => {
    const first = await publish(1, "saude");
    await publish(2, "moda");
    await publish(3, undefined);
    const last = await publish(4, "saude");
    expect(last.segment).toBe("saude");

    const page = await listFeedPosts(db, { segment: "saude", limit: 1 });
    expect(page.items.map((post) => post.id)).toEqual([last.id]);
    const rest = await listFeedPosts(db, {
      segment: "saude",
      limit: 1,
      cursor: page.nextCursor!,
    });
    expect(rest.items.map((post) => post.id)).toEqual([first.id]);
    expect(rest.nextCursor).toBeNull();
    expect((await listFeedPosts(db)).items).toHaveLength(4);

    expect(await countNewPostsSince(db, minutes(1), { segment: "saude" })).toBe(
      1
    );
    expect(await countNewPostsSince(db, T0, { segment: "beleza" })).toBe(0);
  });

  it("keeps the segment when the post is edited and refuses an unknown one", async () => {
    const post = await publish(1, "moda");
    const edited = await updatePost(db, "ana", post.id, { body: "Outro" });
    expect(edited.segment).toBe("moda");
    await expect(
      publish(2, "astrologia" as Segment)
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  });

  it("filters the showcase", async () => {
    const project = { title: "Cardápio" };
    const food = await publish(1, "gastronomia", { project });
    await publish(2, "moda", { project: { title: "Coleção" } });
    const { items } = await listProjects(db, "bia", { segment: "gastronomia" });
    expect(items.map((item) => item.id)).toEqual([food.id]);
  });

  it("saves the segments of a member once, in list order, and finds the member by them", async () => {
    const saved = await profileOf("ana", ["moda", "saude", "moda"]);
    expect(saved.segments).toEqual(["saude", "moda"]);
    await profileOf("bia");

    const idsOf = async (segment?: Segment) =>
      (await searchDirectory(db, { segment })).map((member) => member.userId);
    expect(await idsOf("moda")).toEqual(["ana"]);
    expect(await idsOf("beleza")).toEqual([]);
    expect(await idsOf()).toEqual(["ana", "bia"]);

    await expect(
      profileOf("bia", ["astrologia" as Segment])
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  });

  it("includes segments in the data export", async () => {
    await profileOf("ana", ["varejo"]);
    await publish(1, "varejo");
    const data = await exportUserData(db, "ana");
    expect(data?.profile).toMatchObject({ segments: ["varejo"] });
    expect(data?.posts).toMatchObject([{ segment: "varejo" }]);
  });
});
