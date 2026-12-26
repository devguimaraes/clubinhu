import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createDb, type Database } from "@/db";
import {
  mediaAssets,
  postLinkPreviews,
  projects,
  suspensions,
  topics,
} from "@/db/schema";
import { InMemoryMediaStorage } from "@/lib/seams/media-storage";
import { deleteUserAccountLgpd, exportUserData } from "@/modules/compliance";
import { createMediaUploadIntent } from "@/modules/media";
import { createReport, listOpenReports } from "@/modules/moderation";
import { listNotices } from "@/modules/notices";
import { createTestD1, type TestD1Context } from "@/test/sqlite-d1";
import { minutes, seedMember, seedTopic, T0 } from "@/test/seed";
import {
  createPost,
  deletePost,
  getPostById,
  getPublicPost,
  hasProjects,
  listFeedPosts,
  listProjects,
  searchPostsFts,
  toggleLike,
  updatePost,
} from "./index";

const ADMIN = { userId: "chefe", role: "admin" as const };

describe("projects", () => {
  let ctx: TestD1Context;
  let db: Database;

  beforeEach(async () => {
    ctx = createTestD1();
    db = createDb(ctx.d1);
    await seedTopic(db);
    for (const id of ["ana", "bia", "caio"]) {
      await seedMember(db, id);
    }
    await seedMember(db, "chefe", { role: "admin" });
  });
  afterEach(() => ctx.close());

  const publish = (
    author: string,
    title: string,
    {
      at = T0,
      body = "Objetivo, o que fiz e o resultado.",
      inProgress = false,
    } = {}
  ) =>
    createPost(
      db,
      author,
      { body, project: { title, inProgress } },
      { now: at }
    );
  const vote = (userId: string, targetId: string) =>
    toggleLike(db, userId, { targetType: "post", targetId });
  const titles = async (options?: Parameters<typeof listProjects>[2]) =>
    (await listProjects(db, "ana", options)).items.map(
      (item) => item.project?.title
    );
  const upload = async (owner: string) =>
    (
      await createMediaUploadIntent(db, new InMemoryMediaStorage(), owner, {
        purpose: "post",
        mimeType: "image/png",
        sizeBytes: 1024,
      })
    ).mediaAssetId;

  it("publishes a post with name, link and status, and shows it in the timeline", async () => {
    const project = await createPost(db, "ana", {
      body: "Conta",
      project: { title: " Campanha de Natal ", url: "exemplo.com.br/natal" },
    });
    expect(project.project).toEqual({
      title: "Campanha de Natal",
      url: "https://exemplo.com.br/natal",
      inProgress: false,
    });
    expect((await listFeedPosts(db)).items.map((item) => item.id)).toEqual([
      project.id,
    ]);

    const plain = await createPost(db, "ana", { topicId: "geral", body: "Oi" });
    expect(plain.project).toBeNull();
    expect(await titles()).toEqual(["Campanha de Natal"]);
  });

  it("requires a name, a description and a public link", async () => {
    const refused = [
      { body: "Conta", project: { title: "  " } },
      { body: "Conta", project: { title: "a".repeat(101) } },
      { body: " ", project: { title: "Sem texto" } },
      { body: "Conta", project: { title: "x", url: "javascript:alert(1)" } },
      { body: "Conta", project: { title: "x", url: "http://localhost/a" } },
      { body: "Conta", project: { title: "x", url: "https://a:b@site.com" } },
      { body: "Sem tópico" },
    ];
    for (const input of refused) {
      await expect(createPost(db, "ana", input)).rejects.toMatchObject({
        code: "VALIDATION_ERROR",
      });
    }
    expect(await db.select().from(projects)).toEqual([]);
  });

  it("uses the project topic, or the first active one when it is archived", async () => {
    await db.insert(topics).values({
      id: "bastidores",
      slug: "bastidores",
      name: "Bastidores",
      sortOrder: 9,
      createdAt: T0,
      updatedAt: T0,
    });
    expect((await publish("ana", "Um")).topic.slug).toBe("bastidores");
    await db
      .update(topics)
      .set({ archivedAt: T0 })
      .where(eq(topics.id, "bastidores"));
    expect((await publish("ana", "Dois")).topic.slug).toBe("geral");
  });

  it("counts one vote per member and refuses a vote on your own project", async () => {
    const { id } = await publish("ana", "Rebranding");
    expect(await vote("bia", id)).toEqual({ liked: true, count: 1 });
    expect(await vote("caio", id)).toEqual({ liked: true, count: 2 });
    expect(await vote("bia", id)).toEqual({ liked: false, count: 1 });
    await expect(vote("ana", id)).rejects.toMatchObject({
      code: "FORBIDDEN",
      status: 403,
    });

    const plain = await createPost(db, "ana", { topicId: "geral", body: "Oi" });
    expect(await vote("ana", plain.id)).toEqual({ liked: true, count: 1 });
  });

  it("orders by date or votes, pages, and hides deleted or suspended authors", async () => {
    const first = await publish("ana", "Um", { at: minutes(1) });
    const second = await publish("bia", "Dois", { at: minutes(2) });
    await publish("ana", "Três", { at: minutes(3) });
    await vote("caio", first.id);
    await vote("bia", first.id);
    await vote("caio", second.id);

    expect(await titles()).toEqual(["Três", "Dois", "Um"]);
    expect(await titles({ sort: "voted" })).toEqual(["Um", "Dois", "Três"]);
    expect(await titles({ authorId: "ana" })).toEqual(["Três", "Um"]);
    expect(await listProjects(db, "ana", { limit: 2 })).toMatchObject({
      hasMore: true,
    });
    expect(await titles({ limit: 2, offset: 2 })).toEqual(["Um"]);

    await deletePost(db, ADMIN, first.id);
    await db.insert(suspensions).values({
      id: "s",
      userId: "bia",
      reason: "teste",
      createdAt: T0,
    });
    expect(await titles({ sort: "voted" })).toEqual(["Três"]);
    expect(await hasProjects(db, "ana")).toBe(true);
    expect(await hasProjects(db, "caio")).toBe(false);
  });

  it("edits name, link, status and text, and only for the author", async () => {
    const { id } = await publish("ana", "Rascunho", { inProgress: true });
    const project = { title: "Final", url: "site.com", inProgress: false };
    await expect(
      updatePost(db, "bia", id, { body: "x", project })
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(
      updatePost(db, "ana", id, { body: "", project })
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });

    const updated = await updatePost(db, "ana", id, { body: "Novo", project });
    expect(updated).toMatchObject({
      body: "Novo",
      project: { title: "Final", url: "https://site.com", inProgress: false },
    });
    expect(updated.editedAt).not.toBeNull();

    const plain = await createPost(db, "ana", { topicId: "geral", body: "Oi" });
    await expect(
      updatePost(db, "ana", plain.id, { body: "Oi", project })
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  });

  it("swaps and reorders images, and leaves them alone when not sent", async () => {
    const [a, b, c] = [await upload("ana"), await upload("ana"), await upload("ana")];
    const { id } = await createPost(db, "ana", {
      body: "Conta",
      mediaAssetIds: [a, b],
      project: { title: "Com fotos" },
    });
    const images = async () =>
      (await getPostById(db, id))?.media.map((item) => item.id);

    await updatePost(db, "ana", id, { body: "Conta" });
    expect(await images()).toEqual([a, b]);
    await updatePost(db, "ana", id, { body: "Conta", mediaAssetIds: [c, b] });
    expect(await images()).toEqual([c, b]);
    const [removed] = await db
      .select()
      .from(mediaAssets)
      .where(eq(mediaAssets.id, a));
    expect(removed).toMatchObject({ status: "pending_delete", postId: null });

    const fromOther = await upload("bia");
    for (const invalid of [fromOther, a]) {
      await expect(
        updatePost(db, "ana", id, { body: "x", mediaAssetIds: [invalid] })
      ).rejects.toMatchObject({ code: "INVALID_MEDIA" });
    }
    expect(await images()).toEqual([c, b]);
  });

  it("refreshes the link preview only when the link changes", async () => {
    const asked: string[] = [];
    const options = {
      extractLinkPreview: true,
      linkPreviewOptions: {
        fetchImpl: async (input: RequestInfo | URL) => {
          asked.push(String(input));
          return new Response(
            `<meta property="og:title" content="${asked.length}">`,
            { headers: { "Content-Type": "text/html" } }
          );
        },
      },
    };
    const input = (url: string | null) => ({
      body: "Texto com https://outro.com",
      project: { title: "Link", url },
    });
    const { id } = await createPost(db, "ana", input("https://um.com/"), options);
    await updatePost(db, "ana", id, input("https://um.com/"), options);
    expect(asked).toEqual(["https://um.com/"]);

    const updated = await updatePost(db, "ana", id, input("https://dois.com/"), options);
    expect(updated.linkPreview).toMatchObject({ title: "2" });
    await updatePost(db, "ana", id, { ...input(null), body: "Sem link" }, options);
    expect(asked).toHaveLength(2);
    expect(await db.select().from(postLinkPreviews)).toEqual([]);
  });

  it("finds the project by name and text, also after an edit", async () => {
    const { id } = await publish("ana", "Lançamento Granola", { body: "Reels e bastidores" });
    const found = async (query: string) =>
      (await searchPostsFts(db, { query })).map((item) => item.id);

    expect(await found("granola")).toEqual([id]);
    expect(await found("lancamento reels")).toEqual([id]);
    await updatePost(db, "ana", id, { body: "Só carrossel" });
    expect(await found("granola carrossel")).toEqual([id]);
    expect(await found("reels")).toEqual([]);
    await updatePost(db, "ana", id, {
      body: "Só carrossel",
      project: { title: "Outro nome" },
    });
    expect(await found("granola")).toEqual([]);
    await deletePost(db, ADMIN, id);
    expect(await found("carrossel")).toEqual([]);
  });

  it("tells the author about votes and shows the name to the admin", async () => {
    const { id } = await publish("ana", "Rebranding");
    await vote("bia", id);
    const notice = (await listNotices(db, "ana")).find(
      (item) => item.kind === "like"
    );
    expect(notice).toMatchObject({ isVote: true, excerpt: "Rebranding" });

    await createReport(db, "bia", {
      targetType: "post",
      targetId: id,
      reasonCategory: "spam",
    });
    const [report] = await listOpenReports(db, ADMIN);
    expect(report?.targetPreview).toMatch(/^Rebranding\nObjetivo/);
  });

  it("only shows the name outside when the author allows it", async () => {
    const closed = await publish("ana", "Segredo");
    expect(await getPublicPost(db, closed.id)).toMatchObject({
      isProject: true,
      shared: null,
    });
    const open = await createPost(db, "ana", {
      body: "Conta",
      allowExternalShare: true,
      project: { title: "Aberto" },
    });
    expect((await getPublicPost(db, open.id))?.shared?.projectTitle).toBe(
      "Aberto"
    );
  });

  it("exports the projects and removes them with the account", async () => {
    const { id } = await publish("ana", "Meu");
    await publish("bia", "Da Bia");
    await vote("ana", (await listProjects(db, "ana", { authorId: "bia" })).items[0]!.id);
    expect((await exportUserData(db, "ana"))?.projects).toMatchObject([
      { postId: id, title: "Meu" },
    ]);
    await deleteUserAccountLgpd(db, new InMemoryMediaStorage(), "ana");
    expect(await titles()).toEqual(["Da Bia"]);
    expect(await db.select().from(projects)).toHaveLength(1);
    expect((await listProjects(db, "bia")).items[0]?.likeCount).toBe(0);
  });
});
