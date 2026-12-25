import { randomBytes, randomUUID } from "node:crypto";
import { readdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

const D1_LOCAL_DIR = path.resolve(
  process.cwd(),
  ".wrangler/state/v3/d1/miniflare-D1DatabaseObject"
);

function findLocalD1SqlitePath(): string {
  const entries = readdirSync(D1_LOCAL_DIR).filter((name) =>
    name.endsWith(".sqlite")
  );
  if (entries.length === 0) {
    throw new Error(
      `Local D1 sqlite database not found in ${D1_LOCAL_DIR}. Run pnpm db:migrate:local first.`
    );
  }
  return path.join(D1_LOCAL_DIR, entries[0]!);
}

function withLocalDb<T>(fn: (db: DatabaseSync) => T): T {
  const dbPath = findLocalD1SqlitePath();
  const db = new DatabaseSync(dbPath);
  try {
    db.exec("PRAGMA foreign_keys = ON;");
    db.exec("PRAGMA busy_timeout = 5000;");
    return fn(db);
  } finally {
    db.close();
  }
}

export function createLocalInvitation(options?: {
  maxUses?: number;
  note?: string;
}): { id: string; code: string } {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = randomBytes(12);
  let code = "";
  for (let i = 0; i < 12; i += 1) {
    code += alphabet[bytes[i]! % alphabet.length];
  }
  const id = randomUUID();
  const now = Date.now();
  const expiresAt = now + 7 * 24 * 60 * 60 * 1000;

  withLocalDb((db) => {
    db.prepare(
      `INSERT INTO invitations (
        id, code, created_by_admin_id, note, max_uses, uses_count, expires_at, revoked_at, created_at
      ) VALUES (?, ?, NULL, ?, ?, 0, ?, NULL, ?)`
    ).run(id, code, options?.note ?? "E2E test", options?.maxUses ?? 2, expiresAt, now);
  });

  return { id, code };
}

export function verifyLocalUserEmail(email: string): string {
  return withLocalDb((db) => {
    const normalized = email.trim().toLowerCase();
    const row = db
      .prepare(
        `UPDATE users SET email_verified = 1, updated_at = ? WHERE lower(email) = ? RETURNING id`
      )
      .get(Date.now(), normalized) as { id: string } | undefined;
    if (!row?.id) {
      throw new Error(`User ${email} not found in local D1`);
    }
    return row.id;
  });
}

export function promoteLocalUserToAdmin(email: string): void {
  withLocalDb((db) => {
    const normalized = email.trim().toLowerCase();
    const res = db
      .prepare(
        `UPDATE users SET role = 'admin', updated_at = ? WHERE lower(email) = ?`
      )
      .run(Date.now(), normalized);
    if (Number(res.changes) !== 1) {
      throw new Error(`Could not promote ${email} to admin in local D1`);
    }
  });
}

export function seedLocalOpenReport(params: {
  reporterEmail: string;
  postBodySnippet: string;
  reasonCategory?: string;
  details?: string;
}): { reportId: string; postId: string } {
  return withLocalDb((db) => {
    const userRow = db
      .prepare(`SELECT id FROM users WHERE lower(email) = ? LIMIT 1`)
      .get(params.reporterEmail.trim().toLowerCase()) as
      | { id: string }
      | undefined;
    const postRow = db
      .prepare(
        `SELECT id FROM posts WHERE deleted_at IS NULL AND body LIKE ? ORDER BY created_at DESC LIMIT 1`
      )
      .get(`%${params.postBodySnippet}%`) as { id: string } | undefined;

    if (!userRow?.id || !postRow?.id) {
      throw new Error("Could not find reporter user or target post for E2E report");
    }

    const reportId = randomUUID();
    db.prepare(
      `INSERT INTO reports (
        id, reporter_user_id, target_type, target_id, reason_category, details, status, resolved_by_admin_id, resolved_at, created_at
      ) VALUES (?, ?, 'post', ?, ?, ?, 'open', NULL, NULL, ?)`
    ).run(
      reportId,
      userRow.id,
      postRow.id,
      params.reasonCategory ?? "spam",
      params.details ?? "Denúncia registrada no teste E2E",
      Date.now()
    );

    return { reportId, postId: postRow.id };
  });
}

/** Resposta de outro membro, para gerar um aviso. */
export function seedLocalReply(params: {
  postBodySnippet: string;
  body: string;
}): void {
  withLocalDb((db) => {
    const post = db
      .prepare(
        `SELECT id FROM posts WHERE deleted_at IS NULL AND body LIKE ? ORDER BY created_at DESC LIMIT 1`
      )
      .get(`%${params.postBodySnippet}%`) as { id: string } | undefined;
    if (!post?.id) {
      throw new Error("Could not find target post for E2E reply");
    }

    const userId = randomUUID();
    const suffix = userId.slice(0, 8);
    const now = Date.now();
    db.prepare(
      `INSERT INTO users (id, name, email, email_verified, role, created_at, updated_at)
       VALUES (?, 'Teo Prado', ?, 1, 'member', ?, ?)`
    ).run(userId, `teo.${suffix}@clubinhu.test`, now, now);
    db.prepare(
      `INSERT INTO profiles (user_id, handle, display_name, bio, niche, created_at, updated_at)
       VALUES (?, ?, 'Teo Prado', '', 'creator', ?, ?)`
    ).run(userId, `teo_${suffix}`, now, now);
    db.prepare(
      `INSERT INTO comments (id, post_id, author_id, parent_comment_id, root_comment_id, depth, body, created_at, updated_at)
       VALUES (?, ?, ?, NULL, NULL, 0, ?, ?, ?)`
    ).run(randomUUID(), post.id, userId, params.body, now, now);
  });
}
