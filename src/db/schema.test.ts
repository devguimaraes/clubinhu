import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { beforeEach, describe, expect, it } from "vitest";
import {
  ALLOWED_IMAGE_MIME_TYPES,
  INITIAL_TOPICS,
  PROFILE_NICHES,
  UPLOAD_LIMITS,
} from "./constants";

const DRIZZLE_DIR = path.resolve(import.meta.dirname, "../../drizzle");
const SEED_SQL_PATH = path.join(DRIZZLE_DIR, "seeds/seed.sql");

interface JournalEntry {
  idx: number;
  tag: string;
}

interface Journal {
  entries: JournalEntry[];
}

function loadMigrations(): string[] {
  const journalRaw = fs.readFileSync(
    path.join(DRIZZLE_DIR, "meta/_journal.json"),
    "utf8"
  );
  const journal = JSON.parse(journalRaw) as Journal;
  return journal.entries.map((entry) =>
    fs.readFileSync(path.join(DRIZZLE_DIR, `${entry.tag}.sql`), "utf8")
  );
}

function applySqlWithBreakpoints(db: DatabaseSync, sqlText: string): void {
  const statements = sqlText
    .split("--> statement-breakpoint")
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
  for (const statement of statements) {
    db.exec(statement);
  }
}

function createTestDb(): DatabaseSync {
  const db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys = ON;");
  for (const migration of loadMigrations()) {
    applySqlWithBreakpoints(db, migration);
  }
  return db;
}

function insertUser(
  db: DatabaseSync,
  overrides: { id: string; email: string; role?: "member" | "admin" }
): void {
  const now = Date.now();
  db.prepare(
    `INSERT INTO users (id, name, email, email_verified, role, created_at, updated_at)
     VALUES (?, ?, ?, 1, ?, ?, ?)`
  ).run(
    overrides.id,
    "Membro Teste",
    overrides.email,
    overrides.role ?? "member",
    now,
    now
  );
}

describe("D1 SQLite schema & migrations", () => {
  let db: DatabaseSync;

  beforeEach(() => {
    db = createTestDb();
  });

  describe("domain constants", () => {
    it("matches approved niches, initial topics and upload limits", () => {
      expect(PROFILE_NICHES).toEqual([
        "social_media",
        "creator",
        "agencia",
        "estrategista",
        "audiovisual",
        "outro",
      ]);
      expect(INITIAL_TOPICS.map((topic) => topic.slug)).toEqual([
        "geral",
        "estrategia",
        "conteudo",
        "ferramentas",
        "bastidores",
        "oportunidades",
      ]);
      expect(ALLOWED_IMAGE_MIME_TYPES).not.toContain("image/svg+xml");
      expect(UPLOAD_LIMITS.avatar.maxImageBytes).toBe(2 * 1024 * 1024);
      expect(UPLOAD_LIMITS.post.maxFiles).toBe(4);
      expect(UPLOAD_LIMITS.post.maxImageBytes).toBe(5 * 1024 * 1024);
      expect(UPLOAD_LIMITS.post.maxGifBytes).toBe(8 * 1024 * 1024);
      expect(UPLOAD_LIMITS.comment.maxFiles).toBe(1);
    });
  });

  describe("seed idempotency", () => {
    it("keeps exactly 6 topics matching INITIAL_TOPICS when executed twice", () => {
      const seedSql = fs.readFileSync(SEED_SQL_PATH, "utf8");
      db.exec(seedSql);
      db.exec(seedSql);

      const rows = db
        .prepare(
          "SELECT id, slug, name, description, sort_order FROM topics ORDER BY sort_order ASC"
        )
        .all() as Array<{
        id: string;
        slug: string;
        name: string;
        description: string;
        sort_order: number;
      }>;

      expect(rows).toHaveLength(6);
      expect(
        rows.map((row) => ({
          id: row.id,
          slug: row.slug,
          name: row.name,
          description: row.description,
          sortOrder: row.sort_order,
        }))
      ).toEqual(INITIAL_TOPICS);
    });
  });

  describe("invitations CHECK constraints", () => {
    it("prevents uses_count from exceeding max_uses", () => {
      insertUser(db, { id: "admin-1", email: "admin@clubinhu.test", role: "admin" });
      const now = Date.now();
      const expiresAt = now + 86_400_000;

      db.prepare(
        `INSERT INTO invitations (id, code, created_by_admin_id, max_uses, uses_count, expires_at, created_at)
         VALUES ('inv-1', 'CODE123', 'admin-1', 1, 0, ?, ?)`
      ).run(expiresAt, now);

      db.prepare(
        "UPDATE invitations SET uses_count = uses_count + 1 WHERE id = 'inv-1'"
      ).run();

      expect(() =>
        db
          .prepare(
            "UPDATE invitations SET uses_count = uses_count + 1 WHERE id = 'inv-1'"
          )
          .run()
      ).toThrow(/CHECK constraint failed/i);

      expect(() =>
        db
          .prepare(
            `INSERT INTO invitations (id, code, max_uses, uses_count, expires_at, created_at)
             VALUES ('inv-zero', 'ZERO', 0, 0, ?, ?)`
          )
          .run(expiresAt, now)
      ).toThrow(/CHECK constraint failed/i);

      expect(() =>
        db
          .prepare(
            `INSERT INTO invitations (id, code, max_uses, uses_count, expires_at, created_at)
             VALUES ('inv-neg', 'NEG', 1, -1, ?, ?)`
          )
          .run(expiresAt, now)
      ).toThrow(/CHECK constraint failed/i);
    });
  });

  describe("suspensions partial unique index", () => {
    it("allows only one active suspension per user, but allows revoked + new active", () => {
      insertUser(db, { id: "admin-1", email: "admin@clubinhu.test", role: "admin" });
      insertUser(db, { id: "user-1", email: "user1@clubinhu.test" });
      insertUser(db, { id: "user-2", email: "user2@clubinhu.test" });
      const now = Date.now();

      // Omitindo `active` para confirmar que DEFAULT true grava 1 e ativa o indice parcial
      db.prepare(
        `INSERT INTO suspensions (id, user_id, suspended_by_admin_id, reason, created_at)
         VALUES ('sus-1', 'user-1', 'admin-1', 'Spam', ?)`
      ).run(now);

      expect(() =>
        db
          .prepare(
            `INSERT INTO suspensions (id, user_id, suspended_by_admin_id, reason, active, created_at)
             VALUES ('sus-2', 'user-1', 'admin-1', 'Reincidencia', 1, ?)`
          )
          .run(now)
      ).toThrow(/UNIQUE constraint failed/i);

      // Outro usuario pode ter suspensao ativa ao mesmo tempo
      db.prepare(
        `INSERT INTO suspensions (id, user_id, suspended_by_admin_id, reason, active, created_at)
         VALUES ('sus-other', 'user-2', 'admin-1', 'Abuso', 1, ?)`
      ).run(now);

      // Revoga a primeira suspensao e permite nova suspensao ativa
      db.prepare(
        "UPDATE suspensions SET active = 0, revoked_at = ? WHERE id = 'sus-1'"
      ).run(now + 1000);

      db.prepare(
        `INSERT INTO suspensions (id, user_id, suspended_by_admin_id, reason, active, created_at)
         VALUES ('sus-3', 'user-1', 'admin-1', 'Nova violacao', 1, ?)`
      ).run(now + 2000);

      const activeRows = db
        .prepare(
          "SELECT id FROM suspensions WHERE user_id = 'user-1' AND active = 1"
        )
        .all() as Array<{ id: string }>;
      expect(activeRows).toEqual([{ id: "sus-3" }]);
    });
  });

  describe("media_assets outbox & LGPD constraints", () => {
    it("does not cascade-delete media_assets when User, Post or Comment is deleted", () => {
      db.exec(fs.readFileSync(SEED_SQL_PATH, "utf8"));
      insertUser(db, { id: "user-1", email: "user1@clubinhu.test" });
      const now = Date.now();
      const topicId = INITIAL_TOPICS[0]!.id;

      db.prepare(
        `INSERT INTO posts (id, author_id, topic_id, body, created_at, updated_at)
         VALUES ('post-1', 'user-1', ?, 'Post com imagem', ?, ?)`
      ).run(topicId, now, now);

      db.prepare(
        `INSERT INTO comments (id, post_id, author_id, depth, body, created_at, updated_at)
         VALUES ('comment-1', 'post-1', 'user-1', 0, 'Comentario com gif', ?, ?)`
      ).run(now, now);

      db.prepare(
        `INSERT INTO media_assets (id, owner_user_id, purpose, source, post_id, storage_key, mime_type, size_bytes, status, created_at)
         VALUES ('media-post', 'user-1', 'post', 'r2', 'post-1', 'posts/uuid-1.webp', 'image/webp', 1024, 'attached', ?)`
      ).run(now);

      db.prepare(
        `INSERT INTO media_assets (id, owner_user_id, purpose, source, comment_id, external_url, mime_type, size_bytes, status, created_at)
         VALUES ('media-comment', 'user-1', 'comment', 'giphy', 'comment-1', 'https://media.giphy.com/media/abc/giphy.gif', 'image/gif', 2048, 'attached', ?)`
      ).run(now);

      db.prepare("DELETE FROM comments WHERE id = 'comment-1'").run();
      db.prepare("DELETE FROM posts WHERE id = 'post-1'").run();
      db.prepare("DELETE FROM users WHERE id = 'user-1'").run();

      const remaining = db
        .prepare("SELECT id, status FROM media_assets ORDER BY id ASC")
        .all() as Array<{ id: string; status: string }>;
      expect(remaining).toEqual([
        { id: "media-comment", status: "attached" },
        { id: "media-post", status: "attached" },
      ]);
    });

    it("blocks SVG mime type and enforces r2/giphy location invariants", () => {
      const now = Date.now();

      expect(() =>
        db
          .prepare(
            `INSERT INTO media_assets (id, purpose, source, storage_key, mime_type, size_bytes, created_at)
             VALUES ('m-svg', 'post', 'r2', 'posts/bad.svg', 'image/svg+xml', 100, ?)`
          )
          .run(now)
      ).toThrow(/CHECK constraint failed/i);

      expect(() =>
        db
          .prepare(
            `INSERT INTO media_assets (id, purpose, source, external_url, mime_type, size_bytes, created_at)
             VALUES ('m-r2-bad', 'post', 'r2', 'https://media.giphy.com/x.gif', 'image/gif', 100, ?)`
          )
          .run(now)
      ).toThrow(/CHECK constraint failed/i);

      expect(() =>
        db
          .prepare(
            `INSERT INTO media_assets (id, purpose, source, storage_key, mime_type, size_bytes, created_at)
             VALUES ('m-giphy-bad', 'post', 'giphy', 'posts/x.gif', 'image/gif', 100, ?)`
          )
          .run(now)
      ).toThrow(/CHECK constraint failed/i);
    });
  });

  describe("access_logs survival on user deletion", () => {
    it("retains access_logs rows after deleting the referenced user", () => {
      insertUser(db, { id: "user-1", email: "user1@clubinhu.test" });
      const now = Date.now();

      db.prepare(
        `INSERT INTO access_logs (id, user_id, actor_hash, action, occurred_at)
         VALUES ('log-1', 'user-1', 'hash-abc', 'account.created', ?)`
      ).run(now);

      db.prepare("DELETE FROM users WHERE id = 'user-1'").run();

      const logs = db
        .prepare("SELECT id, user_id, action FROM access_logs WHERE id = 'log-1'")
        .all() as Array<{ id: string; user_id: string; action: string }>;
      expect(logs).toEqual([
        { id: "log-1", user_id: "user-1", action: "account.created" },
      ]);
    });
  });

  describe("profiles, topics, comments & likes integrity", () => {
    it("enforces lowercase handle and valid niche on profiles", () => {
      insertUser(db, { id: "user-1", email: "user1@clubinhu.test" });
      const now = Date.now();

      expect(() =>
        db
          .prepare(
            `INSERT INTO profiles (user_id, handle, display_name, niche, created_at, updated_at)
             VALUES ('user-1', 'AnaMaria', 'Ana Maria', 'social_media', ?, ?)`
          )
          .run(now, now)
      ).toThrow(/CHECK constraint failed/i);

      expect(() =>
        db
          .prepare(
            `INSERT INTO profiles (user_id, handle, display_name, niche, created_at, updated_at)
             VALUES ('user-1', 'anamaria', 'Ana Maria', 'invalido', ?, ?)`
          )
          .run(now, now)
      ).toThrow(/CHECK constraint failed/i);

      db.prepare(
        `INSERT INTO profiles (user_id, handle, display_name, niche, created_at, updated_at)
         VALUES ('user-1', 'anamaria', 'Ana Maria', 'social_media', ?, ?)`
      ).run(now, now);
    });

    it("supports comment tombstones with author_id SET NULL and restricts deleting topics with posts", () => {
      db.exec(fs.readFileSync(SEED_SQL_PATH, "utf8"));
      insertUser(db, { id: "author-1", email: "author1@clubinhu.test" });
      insertUser(db, { id: "author-2", email: "author2@clubinhu.test" });
      const now = Date.now();
      const topicId = INITIAL_TOPICS[0]!.id;

      db.prepare(
        `INSERT INTO posts (id, author_id, topic_id, body, created_at, updated_at)
         VALUES ('post-1', 'author-1', ?, 'Post raiz', ?, ?)`
      ).run(topicId, now, now);

      expect(() =>
        db.prepare("DELETE FROM topics WHERE id = ?").run(topicId)
      ).toThrow(/FOREIGN KEY constraint failed/i);

      db.prepare(
        `INSERT INTO comments (id, post_id, author_id, depth, body, created_at, updated_at)
         VALUES ('c-root', 'post-1', 'author-2', 0, 'Comentario raiz', ?, ?)`
      ).run(now, now);

      db.prepare(
        `INSERT INTO comments (id, post_id, author_id, parent_comment_id, root_comment_id, depth, body, created_at, updated_at)
         VALUES ('c-reply', 'post-1', 'author-1', 'c-root', 'c-root', 1, 'Resposta preservada', ?, ?)`
      ).run(now + 10, now + 10);

      // Deletar author-2 mantem c-root com author_id NULL e preserva resposta
      db.prepare("DELETE FROM users WHERE id = 'author-2'").run();

      const commentsRows = db
        .prepare("SELECT id, author_id, depth FROM comments ORDER BY depth ASC")
        .all() as Array<{ id: string; author_id: string | null; depth: number }>;
      expect(commentsRows).toEqual([
        { id: "c-root", author_id: null, depth: 0 },
        { id: "c-reply", author_id: "author-1", depth: 1 },
      ]);
    });

    it("enforces unique likes per user and target", () => {
      insertUser(db, { id: "user-1", email: "user1@clubinhu.test" });
      const now = Date.now();

      db.prepare(
        `INSERT INTO likes (id, user_id, target_type, target_id, created_at)
         VALUES ('like-1', 'user-1', 'post', 'post-1', ?)`
      ).run(now);

      expect(() =>
        db
          .prepare(
            `INSERT INTO likes (id, user_id, target_type, target_id, created_at)
             VALUES ('like-2', 'user-1', 'post', 'post-1', ?)`
          )
          .run(now)
      ).toThrow(/UNIQUE constraint failed/i);
    });
  });

  describe("posts_fts virtual table & sync triggers", () => {
    it("indexes active posts (diacritics-insensitive) and removes soft-deleted or deleted posts", () => {
      db.exec(fs.readFileSync(SEED_SQL_PATH, "utf8"));
      insertUser(db, { id: "user-1", email: "user1@clubinhu.test" });
      const now = Date.now();
      const topicId = INITIAL_TOPICS[1]!.id;

      db.prepare(
        `INSERT INTO posts (id, author_id, topic_id, body, created_at, updated_at)
         VALUES ('post-active', 'user-1', ?, 'Estratégia de conteúdo para creators', ?, ?)`
      ).run(topicId, now, now);

      db.prepare(
        `INSERT INTO posts (id, author_id, topic_id, body, deleted_at, created_at, updated_at)
         VALUES ('post-deleted-initial', 'user-1', ?, 'Estratégia arquivada', ?, ?, ?)`
      ).run(topicId, now, now, now);

      const search = (query: string) =>
        db
          .prepare("SELECT post_id FROM posts_fts WHERE posts_fts MATCH ?")
          .all(query) as Array<{ post_id: string }>;

      expect(search("estrategia")).toEqual([{ post_id: "post-active" }]);
      expect(search("conteudo")).toEqual([{ post_id: "post-active" }]);

      // Update body sincroniza FTS
      db.prepare(
        "UPDATE posts SET body = 'Roteiro de reels com retenção' WHERE id = 'post-active'"
      ).run();
      expect(search("estrategia")).toEqual([]);
      expect(search("retencao")).toEqual([{ post_id: "post-active" }]);

      // Soft delete remove do FTS
      db.prepare(
        "UPDATE posts SET deleted_at = ? WHERE id = 'post-active'"
      ).run(now + 1000);
      expect(search("retencao")).toEqual([]);

      // Restauracao reindexa no FTS
      db.prepare(
        "UPDATE posts SET deleted_at = NULL WHERE id = 'post-active'"
      ).run();
      expect(search("retencao")).toEqual([{ post_id: "post-active" }]);

      // Hard delete remove do FTS
      db.prepare("DELETE FROM posts WHERE id = 'post-active'").run();
      expect(search("retencao")).toEqual([]);
    });
  });
});
