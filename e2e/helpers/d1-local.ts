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

function insertMember(db: DatabaseSync, name: string): { id: string; handle: string } {
  const id = randomUUID();
  const suffix = id.slice(0, 8);
  const handle = `${name.split(" ")[0]!.toLowerCase()}_${suffix}`;
  const now = Date.now();
  db.prepare(
    `INSERT INTO users (id, name, email, email_verified, role, created_at, updated_at)
     VALUES (?, ?, ?, 1, 'member', ?, ?)`
  ).run(id, name, `${handle}@clubinhu.test`, now, now);
  db.prepare(
    `INSERT INTO profiles (user_id, handle, display_name, bio, niche, created_at, updated_at)
     VALUES (?, ?, ?, '', 'creator', ?, ?)`
  ).run(id, handle, name, now, now);
  return { id, handle };
}

/** Cria um membro e devolve o @ dele. */
export function seedLocalMember(name: string): string {
  return withLocalDb((db) => insertMember(db, name).handle);
}

/** Projeto de outro membro, para receber voto. */
export function seedLocalProject(title: string): void {
  withLocalDb((db) => {
    const topic = db
      .prepare(`SELECT id FROM topics WHERE slug = 'bastidores'`)
      .get() as { id: string } | undefined;
    if (!topic) {
      throw new Error("Could not find the project topic for E2E project");
    }
    const author = insertMember(db, "Lia Duarte");
    const postId = randomUUID();
    const now = Date.now();
    db.prepare(
      `INSERT INTO posts (id, author_id, topic_id, body, created_at, updated_at)
       VALUES (?, ?, ?, 'Identidade nova para um café de bairro.', ?, ?)`
    ).run(postId, author.id, topic.id, now, now);
    db.prepare(
      `INSERT INTO projects (post_id, title, url, in_progress, created_at)
       VALUES (?, ?, NULL, 0, ?)`
    ).run(postId, title, now);
  });
}

/** Resposta de outro membro e um post dele com mencao, para gerar avisos. */
export function seedLocalReply(params: {
  postBodySnippet: string;
  body: string;
  mentionHandle: string;
}): void {
  withLocalDb((db) => {
    const post = db
      .prepare(
        `SELECT id, topic_id FROM posts WHERE deleted_at IS NULL AND body LIKE ? ORDER BY created_at DESC LIMIT 1`
      )
      .get(`%${params.postBodySnippet}%`) as
      | { id: string; topic_id: string }
      | undefined;
    const target = db
      .prepare(`SELECT user_id FROM profiles WHERE handle = ?`)
      .get(params.mentionHandle) as { user_id: string } | undefined;
    if (!post?.id || !target) {
      throw new Error("Could not find target post or member for E2E reply");
    }

    const author = insertMember(db, "Teo Prado");
    const now = Date.now();
    db.prepare(
      `INSERT INTO comments (id, post_id, author_id, parent_comment_id, root_comment_id, depth, body, created_at, updated_at)
       VALUES (?, ?, ?, NULL, NULL, 0, ?, ?, ?)`
    ).run(randomUUID(), post.id, author.id, params.body, now, now);

    const mentionPostId = randomUUID();
    db.prepare(
      `INSERT INTO posts (id, author_id, topic_id, body, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(
      mentionPostId,
      author.id,
      post.topic_id,
      `Vem ver, @${params.mentionHandle}`,
      now,
      now
    );
    db.prepare(
      `INSERT INTO mentions (id, user_id, post_id, comment_id, handle, created_at)
       VALUES (?, ?, ?, NULL, ?, ?)`
    ).run(
      `${mentionPostId}:${target.user_id}`,
      target.user_id,
      mentionPostId,
      params.mentionHandle,
      now
    );
  });
}

/** Resposta que chega enquanto a conversa esta aberta. */
export function seedLocalMessage(params: {
  from: string;
  to: string;
  body: string;
}): void {
  withLocalDb((db) => {
    const idOf = (handle: string) =>
      (
        db.prepare(`SELECT user_id FROM profiles WHERE handle = ?`).get(handle) as
          | { user_id: string }
          | undefined
      )?.user_id ?? "";
    const author = idOf(params.from);
    const [first, second] = [author, idOf(params.to)].sort();
    const conversation = db
      .prepare(
        `UPDATE conversations SET revision = revision + 1 WHERE first_user_id = ? AND second_user_id = ? RETURNING id`
      )
      .get(first!, second!) as { id: string } | undefined;
    if (!conversation) {
      throw new Error("Could not find the conversation for E2E message");
    }
    db.prepare(
      `INSERT INTO direct_messages (id, conversation_id, author_id, body, created_at)
       VALUES (?, ?, ?, ?, ?)`
    ).run(randomUUID(), conversation.id, author, params.body, Date.now());
  });
}

/** Meta de outro membro e o convite dele para a dupla. */
export function seedLocalGoalInvite(params: {
  from: string;
  to: string;
  month: string;
  body: string;
}): void {
  withLocalDb((db) => {
    const now = Date.now();
    db.prepare(
      `INSERT INTO goals (id, user_id, month, body, visibility, created_at, updated_at)
       SELECT ?, user_id, ?, ?, 'pair', ?, ? FROM profiles WHERE handle = ?`
    ).run(randomUUID(), params.month, params.body, now, now, params.from);
    db.prepare(
      `INSERT INTO goal_pairs (id, month, inviter_id, invitee_id, created_at)
       SELECT ?, ?, a.user_id, b.user_id, ? FROM profiles a, profiles b
       WHERE a.handle = ? AND b.handle = ?`
    ).run(randomUUID(), params.month, now, params.from, params.to);
  });
}

/** Uma palavra que ja comecou nao sai pela tela, entao a limpeza e no banco. */
export function clearLocalWords(): void {
  withLocalDb((db) => {
    db.exec("DELETE FROM word_plays; DELETE FROM word_rounds;");
  });
}
