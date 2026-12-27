import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createDb, type Database } from "@/db";
import {
  accessLogs,
  mediaAssets,
  posts,
  sessions,
  suspensions,
  users,
} from "@/db/schema";
import { InMemoryEmailSender } from "@/lib/seams/email-sender";
import { InMemoryMediaStorage } from "@/lib/seams/media-storage";
import {
  countNewPostsSince,
  createPost,
  createTopic,
  deletePost,
  getPostById,
  listFeedPosts,
  searchPostsFts,
} from "@/modules/community";
import { requireMember, requireUser } from "@/modules/identity";
import { createMediaUploadIntent } from "@/modules/media";
import { upsertProfile } from "@/modules/identity";
import { createTestD1, type TestD1Context } from "@/test/sqlite-d1";
import {
  createReport,
  listMembersForAdmin,
  listOpenReports,
  resolveReport,
  revokeUserSuspension,
  suspendUser,
} from "./index";

async function seedUser(
  db: Database,
  id: string,
  role: "member" | "admin" = "member"
): Promise<void> {
  const now = new Date();
  await db.insert(users).values({
    id,
    name: `User ${id}`,
    email: `${id}@clubinhu.test`,
    emailVerified: true,
    role,
    createdAt: now,
    updatedAt: now,
  });
}

describe("moderation module", () => {
  let ctx: TestD1Context;
  let db: Database;
  let emailSender: InMemoryEmailSender;
  let storage: InMemoryMediaStorage;

  beforeEach(async () => {
    ctx = createTestD1();
    db = createDb(ctx.d1);
    emailSender = new InMemoryEmailSender();
    storage = new InMemoryMediaStorage();
    await seedUser(db, "admin-1", "admin");
    await seedUser(db, "alice", "member");
    await seedUser(db, "bob", "member");
  });

  afterEach(() => {
    ctx.close();
  });

  it("finds an account by name, handle or e-mail, for admins only", async () => {
    await upsertProfile(db, "alice", {
      handle: "alice_mkt",
      displayName: "Alícia Prado",
      niche: "social_media",
    });
    const admin = { userId: "admin-1", role: "admin" as const };
    const find = async (query: string, limit = 10) =>
      (
        await listMembersForAdmin(db, admin, { query, limit, offset: 0 })
      ).map((member) => member.id);

    expect(await find("prado")).toEqual(["alice"]);
    expect(await find("@alice_m")).toEqual(["alice"]);
    expect(await find("BOB@clubinhu")).toEqual(["bob"]);
    expect(await find("100%")).toEqual([]);
    expect(await find("")).toHaveLength(3);
    expect(await find("", 2)).toHaveLength(2);

    await suspendUser(db, admin, { targetUserId: "bob", reason: "Spam repetido" });
    const [bob] = await listMembersForAdmin(db, admin, {
      query: "bob",
      limit: 1,
      offset: 0,
    });
    expect(bob?.suspensionReason).toBe("Spam repetido");
    await expect(
      listMembersForAdmin(
        db,
        { userId: "alice", role: "member" },
        { query: "", limit: 10, offset: 0 }
      )
    ).rejects.toMatchObject({ status: 403 });
  });

  describe("reports", () => {
    it("creates report, sends alert email to Admin, and resolves with content removal + pending_delete media", async () => {
      const adminActor = { userId: "admin-1", role: "admin" as const };
      const memberActor = { userId: "bob", role: "member" as const };

      const topic = await createTopic(db, adminActor, {
        slug: "geral",
        name: "Geral",
      });
      const intent = await createMediaUploadIntent(db, storage, "alice", {
        purpose: "post",
        mimeType: "image/png",
        sizeBytes: 512,
      });
      const post = await createPost(db, "alice", {
        topicId: topic.id,
        body: "Conteúdo denunciado <script>alert(1)</script>",
        mediaAssetIds: [intent.mediaAssetId],
      });

      const { report, alertSent } = await createReport(
        db,
        "bob",
        {
          targetType: "post",
          targetId: post.id,
          reasonCategory: "spam",
          details: "Links suspeitos <b>teste</b>",
        },
        {
          emailSender,
          adminAlertEmail: "admin@clubinhu.test",
        }
      );

      expect(report.status).toBe("open");
      expect(alertSent).toBe(true);
      expect(emailSender.sent).toHaveLength(1);
      expect(emailSender.sent[0]?.to).toBe("admin@clubinhu.test");
      expect(emailSender.sent[0]?.html).toContain("&lt;b&gt;teste&lt;/b&gt;");

      // Membro nao pode listar fila nem resolver.
      await expect(listOpenReports(db, memberActor)).rejects.toMatchObject({
        code: "FORBIDDEN",
        status: 403,
      });

      const openQueue = await listOpenReports(db, adminActor);
      expect(openQueue).toHaveLength(1);
      expect(openQueue[0]?.id).toBe(report.id);

      const resolved = await resolveReport(db, adminActor, report.id, {
        resolution: "resolved_removed",
      });
      expect(resolved.status).toBe("resolved_removed");

      // Post marcado como deletedAt e midia como pending_delete.
      const [postRow] = await db
        .select()
        .from(posts)
        .where(eq(posts.id, post.id));
      expect(postRow?.deletedAt).not.toBeNull();

      const [mediaRow] = await db
        .select()
        .from(mediaAssets)
        .where(eq(mediaAssets.id, intent.mediaAssetId));
      expect(mediaRow?.status).toBe("pending_delete");

      // Dupla resolucao bloqueada.
      await expect(
        resolveReport(db, adminActor, report.id, {
          resolution: "resolved_dismissed",
        })
      ).rejects.toMatchObject({ code: "CONFLICT", status: 409 });

      // AccessLog gravado para criacao e resolucao.
      const logs = await db.select().from(accessLogs);
      expect(logs.map((l) => l.action)).toEqual([
        "moderation.report.created",
        "moderation.report.resolved",
      ]);
    });

    it("keeps report creation successful even if alert email fails", async () => {
      const adminActor = { userId: "admin-1", role: "admin" as const };
      const topic = await createTopic(db, adminActor, {
        slug: "geral",
        name: "Geral",
      });
      const post = await createPost(db, "alice", {
        topicId: topic.id,
        body: "Post válido",
      });

      emailSender.shouldFail = true;
      const { report, alertSent } = await createReport(
        db,
        "bob",
        {
          targetType: "post",
          targetId: post.id,
          reasonCategory: "other",
        },
        {
          emailSender,
          adminAlertEmail: "admin@clubinhu.test",
        }
      );

      expect(report.status).toBe("open");
      expect(alertSent).toBe(false);
    });

    it("resolves report when target post was already deleted (NOT_FOUND)", async () => {
      const adminActor = { userId: "admin-1", role: "admin" as const };
      const topic = await createTopic(db, adminActor, {
        slug: "geral",
        name: "Geral",
      });
      const post = await createPost(db, "alice", {
        topicId: topic.id,
        body: "Post que o autor apaga antes da moderacao",
      });

      const { report } = await createReport(db, "bob", {
        targetType: "post",
        targetId: post.id,
        reasonCategory: "spam",
      });

      await deletePost(db, { userId: "alice", role: "member" }, post.id);

      const resolved = await resolveReport(db, adminActor, report.id, {
        resolution: "resolved_removed",
      });
      expect(resolved.status).toBe("resolved_removed");
    });

    it("propagates transient DB errors during content removal without marking report resolved", async () => {
      const adminActor = { userId: "admin-1", role: "admin" as const };
      const topic = await createTopic(db, adminActor, {
        slug: "geral",
        name: "Geral",
      });
      const post = await createPost(db, "alice", {
        topicId: topic.id,
        body: "Post com falha transitoria no delete",
      });

      const { report } = await createReport(db, "bob", {
        targetType: "post",
        targetId: post.id,
        reasonCategory: "spam",
      });

      // Forca erro transitorio na atualizacao do post via trigger temporario.
      ctx.sqlite.exec(`
        CREATE TRIGGER trg_fail_post_soft_delete
        BEFORE UPDATE OF deleted_at ON posts
        BEGIN
          SELECT RAISE(ABORT, 'simulated_transient_d1_error');
        END;
      `);

      await expect(
        resolveReport(db, adminActor, report.id, {
          resolution: "resolved_removed",
        })
      ).rejects.toThrow();

      ctx.sqlite.exec("DROP TRIGGER trg_fail_post_soft_delete;");

      const openQueue = await listOpenReports(db, adminActor);
      expect(openQueue).toHaveLength(1);
      expect(openQueue[0]?.id).toBe(report.id);
    });
  });

  describe("suspensions", () => {
    it("prevents self-suspension, invalidates sessions immediately, blocks requireMember, and revokes cleanly", async () => {
      const adminActor = { userId: "admin-1", role: "admin" as const };
      const now = new Date();
      const expiresAt = new Date(now.getTime() + 60 * 60 * 1000);

      await expect(
        suspendUser(db, adminActor, {
          targetUserId: "admin-1",
          reason: "Tentativa de auto-suspensão",
        })
      ).rejects.toMatchObject({ code: "INVALID_OPERATION", status: 400 });

      // Cria sessao ativa para alice.
      await db.insert(sessions).values({
        id: "s-alice",
        userId: "alice",
        token: "tok-alice",
        expiresAt,
        createdAt: now,
        updatedAt: now,
      });

      const result = await suspendUser(
        db,
        adminActor,
        {
          targetUserId: "alice",
          reason: "Envio recorrente de spam na comunidade",
        },
        { emailSender, now }
      );

      expect(result.suspension.active).toBe(true);
      expect(result.invalidatedSessionsCount).toBe(1);
      expect(result.notificationSent).toBe(true);
      expect(emailSender.sent[0]?.to).toBe("alice@clubinhu.test");

      // Todas as sessoes da alice foram invalidadas no D1.
      expect(
        await db.select().from(sessions).where(eq(sessions.userId, "alice"))
      ).toHaveLength(0);

      // Mesmo se uma nova sessao existir, requireMember bloqueia imediatamente.
      await db.insert(sessions).values({
        id: "s-alice-2",
        userId: "alice",
        token: "tok-alice-2",
        expiresAt,
        createdAt: now,
        updatedAt: now,
      });
      const stubAuth = {
        api: {
          getSession: async () => ({
            session: {
              id: "s-alice-2",
              userId: "alice",
              token: "tok-alice-2",
              expiresAt,
            },
            user: { id: "alice" },
          }),
        },
      };

      await expect(
        requireMember({ auth: stubAuth, db, headers: new Headers(), now })
      ).rejects.toMatchObject({ code: "SUSPENDED", status: 403 });

      // requireUser continua liberado para privacidade/exportacao LGPD.
      const userCtx = await requireUser({
        auth: stubAuth,
        db,
        headers: new Headers(),
        now,
      });
      expect(userCtx.suspensionReason).toBe(
        "Envio recorrente de spam na comunidade"
      );

      // Revoga suspensao e confirma acesso restaurado.
      const revoked = await revokeUserSuspension(db, adminActor, "alice", {
        now: new Date(now.getTime() + 5_000),
      });
      expect(revoked.active).toBe(false);
      expect(revoked.revokedAt).not.toBeNull();

      const restoredCtx = await requireMember({
        auth: stubAuth,
        db,
        headers: new Headers(),
        now,
      });
      expect(restoredCtx.user.id).toBe("alice");

      const activeRows = await db
        .select()
        .from(suspensions)
        .where(eq(suspensions.userId, "alice"));
      expect(activeRows[0]?.active).toBe(false);

      const logs = await db.select().from(accessLogs);
      expect(logs.map((l) => l.action)).toEqual([
        "moderation.user.suspended",
        "moderation.user.unsuspended",
      ]);
    });

    it("hides suspended member posts from feed, counts, search, and detail until suspension is revoked", async () => {
      const adminActor = { userId: "admin-1", role: "admin" as const };
      const topic = await createTopic(db, adminActor, {
        slug: "geral",
        name: "Geral",
      });
      const beforePost = new Date("2026-12-23T10:00:00.000Z");
      const postTime = new Date("2026-12-23T10:05:00.000Z");

      const post = await createPost(
        db,
        "alice",
        {
          topicId: topic.id,
          body: "Estrategia exclusiva de reels para creators",
        },
        { now: postTime }
      );

      expect((await listFeedPosts(db, {}, "bob")).items).toHaveLength(1);
      expect(await countNewPostsSince(db, beforePost)).toBe(1);
      expect(
        await searchPostsFts(db, { query: "reels" }, "bob")
      ).toHaveLength(1);
      expect(await getPostById(db, post.id, "bob")).not.toBeNull();

      await suspendUser(db, adminActor, {
        targetUserId: "alice",
        reason: "Violação temporária das diretrizes",
      });

      expect((await listFeedPosts(db, {}, "bob")).items).toHaveLength(0);
      expect(await countNewPostsSince(db, beforePost)).toBe(0);
      expect(
        await searchPostsFts(db, { query: "reels" }, "bob")
      ).toHaveLength(0);
      expect(await getPostById(db, post.id, "bob")).toBeNull();

      await revokeUserSuspension(db, adminActor, "alice");

      expect((await listFeedPosts(db, {}, "bob")).items).toHaveLength(1);
      expect(await countNewPostsSince(db, beforePost)).toBe(1);
      expect(
        await searchPostsFts(db, { query: "reels" }, "bob")
      ).toHaveLength(1);
      expect(await getPostById(db, post.id, "bob")).not.toBeNull();
    });
  });
});
