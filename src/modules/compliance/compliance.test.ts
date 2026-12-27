import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createDb, type Database } from "@/db";
import {
  accessLogs,
  comments,
  likes,
  mediaAssets,
  posts,
  profiles,
  reports,
  sessions,
  topics,
  users,
  verifications,
} from "@/db/schema";
import { InMemoryMediaStorage } from "@/lib/seams/media-storage";
import { createTestD1, type TestD1Context } from "@/test/sqlite-d1";
import {
  ACCESS_LOG_RETENTION_DAYS,
  deleteUserAccountLgpd,
  exportUserData,
  listPendingDeleteR2Assets,
  purgeExpiredAccess,
  purgeExpiredAccessLogs,
  recordAccessLog,
} from "./index";

async function seedTopic(db: Database, id = "topic-geral"): Promise<void> {
  const now = new Date();
  await db.insert(topics).values({
    id,
    slug: "geral",
    name: "Geral",
    sortOrder: 0,
    createdAt: now,
    updatedAt: now,
  });
}

async function seedUser(
  db: Database,
  id: string,
  email: string,
  name = "Membro"
): Promise<void> {
  const now = new Date();
  await db.insert(users).values({
    id,
    name,
    email,
    emailVerified: true,
    role: "member",
    createdAt: now,
    updatedAt: now,
  });
}

describe("compliance module", () => {
  let ctx: TestD1Context;
  let db: Database;
  let storage: InMemoryMediaStorage;

  beforeEach(async () => {
    ctx = createTestD1();
    db = createDb(ctx.d1);
    storage = new InMemoryMediaStorage();
    await seedTopic(db);
  });

  afterEach(() => {
    ctx.close();
  });

  describe("access logs", () => {
    it("records append-only access logs without leaking sensitive fields", async () => {
      const { id } = await recordAccessLog(db, {
        userId: "u-1",
        action: "auth.session.created",
        ipAddress: "203.0.113.10",
        userAgent: "Vitest/1.0",
        metadata: {
          method: "google",
          password: "super-secret-password",
          sessionToken: "tok-secret",
          signedUrl: "https://bucket.r2.cloudflarestorage.com/a?X-Amz-Signature=deadbeef",
        },
      });

      const [row] = await db
        .select()
        .from(accessLogs)
        .where(eq(accessLogs.id, id));

      expect(row).toBeDefined();
      expect(row?.actorHash).toMatch(/^[a-f0-9]{64}$/);
      expect(row?.metadata).toBe(JSON.stringify({ method: "google" }));
      expect(row?.metadata).not.toContain("super-secret-password");
      expect(row?.metadata).not.toContain("tok-secret");
      expect(row?.metadata).not.toContain("X-Amz-Signature");
    });

    it("keeps access logs for at least 6 months, whatever the semester", async () => {
      const now = new Date("2026-12-23T00:00:00.000Z");
      const msPerDay = 24 * 60 * 60 * 1000;

      const oldLog = await recordAccessLog(db, {
        userId: "u-old",
        action: "old.event",
        occurredAt: new Date(now.getTime() - (ACCESS_LOG_RETENTION_DAYS + 1) * msPerDay),
      });
      const recentLog = await recordAccessLog(db, {
        userId: "u-new",
        action: "recent.event",
        occurredAt: new Date(now.getTime() - (ACCESS_LOG_RETENTION_DAYS - 1) * msPerDay),
      });

      const result = await purgeExpiredAccessLogs(db, now);
      expect(result.deletedCount).toBe(1);

      const remaining = await db.select().from(accessLogs);
      expect(remaining.map((r) => r.id)).toEqual([recentLog.id]);
      expect(remaining.map((r) => r.id)).not.toContain(oldLog.id);

      // De 1 de julho a 1 de janeiro sao 184 dias, o maior semestre.
      expect(ACCESS_LOG_RETENTION_DAYS * msPerDay).toBeGreaterThanOrEqual(
        Date.UTC(2027, 0, 1) - Date.UTC(2026, 6, 1)
      );
    });

    it("purges expired sessions and links, and keeps the ones still valid", async () => {
      await seedUser(db, "u-alice", "alice@clubinhu.test", "Alice");
      const now = new Date("2026-12-23T00:00:00.000Z");
      const at = (minutes: number) => new Date(now.getTime() + minutes * 60_000);
      const dates = { createdAt: now, updatedAt: now };
      await db.insert(sessions).values([
        { id: "s-old", userId: "u-alice", token: "t1", expiresAt: at(-1), ...dates },
        { id: "s-live", userId: "u-alice", token: "t2", expiresAt: at(1), ...dates },
      ]);
      await db.insert(verifications).values([
        { id: "v-old", identifier: "a", value: "x", expiresAt: at(-1), ...dates },
        { id: "v-live", identifier: "b", value: "y", expiresAt: at(1), ...dates },
      ]);

      expect(await purgeExpiredAccess(db, now)).toEqual({
        sessionsCount: 1,
        linksCount: 1,
      });
      expect((await db.select().from(sessions)).map((row) => row.id)).toEqual([
        "s-live",
      ]);
      expect(
        (await db.select().from(verifications)).map((row) => row.id)
      ).toEqual(["v-live"]);
    });
  });

  describe("LGPD export", () => {
    it("exports only data belonging to the requesting userId", async () => {
      await seedUser(db, "u-alice", "alice@clubinhu.test", "Alice");
      await seedUser(db, "u-bob", "bob@clubinhu.test", "Bob");

      const now = new Date();
      await db.insert(profiles).values({
        userId: "u-alice",
        handle: "alice",
        displayName: "Alice",
        niche: "creator",
        createdAt: now,
        updatedAt: now,
      });
      await db.insert(posts).values([
        {
          id: "post-alice",
          authorId: "u-alice",
          topicId: "topic-geral",
          body: "Post exclusivo da Alice",
          createdAt: now,
          updatedAt: now,
        },
        {
          id: "post-bob",
          authorId: "u-bob",
          topicId: "topic-geral",
          body: "Post privado do Bob",
          createdAt: now,
          updatedAt: now,
        },
      ]);
      await db.insert(comments).values([
        {
          id: "c-alice",
          postId: "post-bob",
          authorId: "u-alice",
          depth: 0,
          body: "Comentário da Alice",
          createdAt: now,
          updatedAt: now,
        },
        {
          id: "c-bob",
          postId: "post-alice",
          authorId: "u-bob",
          depth: 0,
          body: "Comentário do Bob",
          createdAt: now,
          updatedAt: now,
        },
      ]);
      await db.insert(likes).values([
        {
          id: "l-alice",
          userId: "u-alice",
          targetType: "post",
          targetId: "post-bob",
          createdAt: now,
        },
        {
          id: "l-bob",
          userId: "u-bob",
          targetType: "post",
          targetId: "post-alice",
          createdAt: now,
        },
      ]);
      await db.insert(reports).values([
        {
          id: "rep-alice",
          reporterUserId: "u-alice",
          targetType: "post",
          targetId: "post-bob",
          reasonCategory: "spam",
          createdAt: now,
        },
        {
          id: "rep-bob",
          reporterUserId: "u-bob",
          targetType: "post",
          targetId: "post-alice",
          reasonCategory: "other",
          createdAt: now,
        },
      ]);

      await db.insert(mediaAssets).values([
        {
          id: "m-alice-export",
          ownerUserId: "u-alice",
          purpose: "post",
          source: "r2",
          postId: "post-alice",
          storageKey: "post/u-alice/secret-internal-key.png",
          mimeType: "image/png",
          sizeBytes: 1234,
          status: "attached",
          createdAt: now,
        },
        {
          id: "m-bob-export",
          ownerUserId: "u-bob",
          purpose: "post",
          source: "r2",
          postId: "post-bob",
          storageKey: "post/u-bob/private.png",
          mimeType: "image/png",
          sizeBytes: 5678,
          status: "attached",
          createdAt: now,
        },
      ]);

      const exported = await exportUserData(db, "u-alice");
      expect(exported).not.toBeNull();
      expect(exported?.user.id).toBe("u-alice");
      expect(exported?.profile?.handle).toBe("alice");
      expect(exported?.posts.map((p) => p.id)).toEqual(["post-alice"]);
      expect(exported?.comments.map((c) => c.id)).toEqual(["c-alice"]);
      expect(exported?.likes.map((l) => l.id)).toEqual(["l-alice"]);
      expect(exported?.reports.map((r) => r.id)).toEqual(["rep-alice"]);
      expect(exported?.mediaAssets.map((m) => m.id)).toEqual(["m-alice-export"]);
      expect(exported?.mediaAssets[0]).not.toHaveProperty("storageKey");
    });
  });

  describe("LGPD account deletion (ADR-0006)", () => {
    it("deletes posts & cleans posts_fts, removes leaf comments, tombstones comments with replies, deletes R2 media, and preserves access_logs", async () => {
      await seedUser(db, "u-alice", "alice@clubinhu.test", "Alice");
      await seedUser(db, "u-bob", "bob@clubinhu.test", "Bob");

      const now = new Date();
      await db.insert(profiles).values({
        userId: "u-alice",
        handle: "alice",
        displayName: "Alice",
        niche: "social_media",
        createdAt: now,
        updatedAt: now,
      });
      await db.insert(sessions).values({
        id: "s-alice",
        userId: "u-alice",
        token: "tok-alice",
        expiresAt: new Date(now.getTime() + 60_000),
        createdAt: now,
        updatedAt: now,
      });

      const logRecord = await recordAccessLog(db, {
        userId: "u-alice",
        action: "auth.session.created",
        ipAddress: "198.51.100.7",
      });

      await db.insert(posts).values([
        {
          id: "post-alice",
          authorId: "u-alice",
          topicId: "topic-geral",
          body: "Conteúdo único pesquisável zyzzyva",
          createdAt: now,
          updatedAt: now,
        },
        {
          id: "post-bob",
          authorId: "u-bob",
          topicId: "topic-geral",
          body: "Post do Bob que permanece",
          createdAt: now,
          updatedAt: now,
        },
      ]);

      // Confirma que o post da Alice esta indexado no FTS5 antes da exclusao.
      const ftsBefore = ctx.sqlite
        .prepare("SELECT post_id FROM posts_fts WHERE posts_fts MATCH ?")
        .all("zyzzyva");
      expect(ftsBefore).toHaveLength(1);

      // No post do Bob: Alice tem 1 comentario folha e 1 comentario pai com resposta do Bob.
      await db.insert(comments).values([
        {
          id: "c-alice-leaf",
          postId: "post-bob",
          authorId: "u-alice",
          parentCommentId: null,
          rootCommentId: null,
          depth: 0,
          body: "Comentário folha da Alice",
          createdAt: now,
          updatedAt: now,
        },
        {
          id: "c-alice-parent",
          postId: "post-bob",
          authorId: "u-alice",
          parentCommentId: null,
          rootCommentId: null,
          depth: 0,
          body: "Pergunta original da Alice com dado pessoal",
          createdAt: now,
          updatedAt: now,
        },
        {
          id: "c-bob-reply",
          postId: "post-bob",
          authorId: "u-bob",
          parentCommentId: "c-alice-parent",
          rootCommentId: "c-alice-parent",
          depth: 1,
          body: "Resposta útil do Bob",
          createdAt: now,
          updatedAt: now,
        },
      ]);

      // Midia R2 e GIPHY pertencentes a Alice.
      storage.objects.add("posts/alice-1.png");
      storage.objects.add("avatars/alice.jpg");
      await db.insert(mediaAssets).values([
        {
          id: "m-r2-post",
          ownerUserId: "u-alice",
          purpose: "post",
          source: "r2",
          postId: "post-alice",
          storageKey: "posts/alice-1.png",
          mimeType: "image/png",
          sizeBytes: 2048,
          status: "attached",
          createdAt: now,
        },
        {
          id: "m-r2-avatar",
          ownerUserId: "u-alice",
          purpose: "avatar",
          source: "r2",
          storageKey: "avatars/alice.jpg",
          mimeType: "image/jpeg",
          sizeBytes: 1024,
          status: "attached",
          createdAt: now,
        },
        {
          id: "m-giphy",
          ownerUserId: "u-alice",
          purpose: "comment",
          source: "giphy",
          commentId: "c-alice-parent",
          externalUrl: "https://media.giphy.com/media/abc/giphy.gif",
          mimeType: "image/gif",
          sizeBytes: 4096,
          status: "attached",
          createdAt: now,
        },
      ]);

      const result = await deleteUserAccountLgpd(db, storage, "u-alice", now);
      expect(result.deleted).toBe(true);
      expect(result.deletedPostsCount).toBe(1);
      expect(result.deletedCommentsCount).toBe(1);
      expect(result.tombstonedCommentsCount).toBe(1);
      expect(result.markedMediaCount).toBe(3);
      expect(result.deletedR2ObjectsCount).toBe(2);
      expect(result.pendingR2RetryCount).toBe(0);

      // User, profile, sessions e posts removidos.
      expect(await db.select().from(users).where(eq(users.id, "u-alice"))).toHaveLength(0);
      expect(await db.select().from(profiles).where(eq(profiles.userId, "u-alice"))).toHaveLength(0);
      expect(await db.select().from(sessions).where(eq(sessions.userId, "u-alice"))).toHaveLength(0);
      expect(await db.select().from(posts).where(eq(posts.id, "post-alice"))).toHaveLength(0);

      // FTS5 completamente limpo apos exclusao.
      const ftsAfter = ctx.sqlite
        .prepare("SELECT post_id FROM posts_fts WHERE posts_fts MATCH ?")
        .all("zyzzyva");
      expect(ftsAfter).toHaveLength(0);

      // Comentario folha removido; comentario com filho virou tombstone sem dados pessoais.
      expect(await db.select().from(comments).where(eq(comments.id, "c-alice-leaf"))).toHaveLength(0);
      const [tombstone] = await db
        .select()
        .from(comments)
        .where(eq(comments.id, "c-alice-parent"));
      expect(tombstone?.authorId).toBeNull();
      expect(tombstone?.body).toBe("");
      expect(tombstone?.deletedAt).not.toBeNull();

      // Resposta do Bob preservada intacta.
      const [bobReply] = await db
        .select()
        .from(comments)
        .where(eq(comments.id, "c-bob-reply"));
      expect(bobReply?.authorId).toBe("u-bob");
      expect(bobReply?.body).toBe("Resposta útil do Bob");

      // Objetos R2 removidos e linhas media_assets limpas.
      expect(storage.deletedKeys).toContain("posts/alice-1.png");
      expect(storage.deletedKeys).toContain("avatars/alice.jpg");
      expect(await db.select().from(mediaAssets)).toHaveLength(0);

      // access_logs preservados.
      const logs = await db
        .select()
        .from(accessLogs)
        .where(eq(accessLogs.id, logRecord.id));
      expect(logs).toHaveLength(1);
    });

    it("keeps R2 media_assets as pending_delete when storage deletion fails for Cron retry", async () => {
      await seedUser(db, "u-fail", "fail@clubinhu.test", "Fail");
      const now = new Date();
      storage.objects.add("posts/retry.webp");
      storage.failDeleteKeys.add("posts/retry.webp");

      await db.insert(mediaAssets).values({
        id: "m-retry",
        ownerUserId: "u-fail",
        purpose: "post",
        source: "r2",
        storageKey: "posts/retry.webp",
        mimeType: "image/webp",
        sizeBytes: 512,
        status: "attached",
        createdAt: now,
      });

      const result = await deleteUserAccountLgpd(db, storage, "u-fail", now);
      expect(result.deleted).toBe(true);
      expect(result.deletedR2ObjectsCount).toBe(0);
      expect(result.pendingR2RetryCount).toBe(1);

      const pending = await listPendingDeleteR2Assets(db);
      expect(pending).toEqual([
        { id: "m-retry", storageKey: "posts/retry.webp" },
      ]);

      const [assetRow] = await db
        .select()
        .from(mediaAssets)
        .where(eq(mediaAssets.id, "m-retry"));
      expect(assetRow?.status).toBe("pending_delete");
      expect(assetRow?.ownerUserId).toBeNull();
    });
  });
});
