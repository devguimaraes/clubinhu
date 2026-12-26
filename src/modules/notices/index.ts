import { eq, sql } from "drizzle-orm";
import type { Database } from "@/db";
import type { LikeTargetType, LiveStatus } from "@/db/constants";
import { profiles } from "@/db/schema";

const MAX_NOTICES = 40;
const NAMES_PER_LIKE = 2;

interface NoticeBase {
  id: string;
  at: Date;
  isNew: boolean;
}

interface NoticeActor {
  id: string;
  name: string;
  handle: string | null;
  avatarMediaId: string | null;
}

export type Notice = NoticeBase &
  (
    | {
        kind: "reply";
        actor: NoticeActor;
        postId: string;
        commentId: string;
        /** Vazio quando a resposta so tem midia. */
        excerpt: string;
        toComment: boolean;
      }
    | {
        kind: "mention";
        actor: NoticeActor;
        postId: string;
        /** Nulo quando a mencao esta no proprio Post. */
        commentId: string | null;
        excerpt: string;
      }
    | {
        kind: "like";
        /** Quem curtiu por ultimo primeiro. */
        actors: NoticeActor[];
        total: number;
        target: LikeTargetType;
        /** Curtida em um Project: conta como voto. */
        isVote: boolean;
        postId: string;
        commentId: string | null;
        excerpt: string;
      }
    | {
        kind: "live";
        liveId: string;
        title: string;
        startsAt: Date;
        status: LiveStatus;
      }
    | { kind: "welcome" }
  );

interface ReplyRow {
  id: string;
  post_id: string;
  body: string;
  created_at: number;
  to_comment: number;
  author_id: string;
  name: string | null;
  handle: string | null;
  avatar: string | null;
}

interface MentionRow {
  id: string;
  post_id: string;
  comment_id: string | null;
  body: string;
  created_at: number;
  author_id: string;
  name: string | null;
  handle: string | null;
  avatar: string | null;
}

interface LikeRow {
  target_type: LikeTargetType;
  target_id: string;
  post_id: string;
  body: string;
  project_title: string | null;
  total: number;
  last_at: number;
  user_id: string;
  name: string | null;
  handle: string | null;
  avatar: string | null;
}

const notSuspended = (column: string) =>
  sql.raw(
    `NOT EXISTS (SELECT 1 FROM suspensions s WHERE s.user_id = ${column} AND s.active = 1)`
  );

const actorOf = (
  id: string,
  row: { name: string | null; handle: string | null; avatar: string | null }
): NoticeActor => ({
  id,
  name: row.name ?? "Membro",
  handle: row.handle,
  avatarMediaId: row.avatar,
});

/**
 * Os avisos nao tem tabela propria: saem do que ja existe (comentarios,
 * mencoes, curtidas e lives). Assim, apagou o comentario, o aviso some junto.
 */
export async function listNotices(
  db: Database,
  userId: string
): Promise<Notice[]> {
  const [profile] = await db
    .select({ seenAt: profiles.noticesSeenAt, createdAt: profiles.createdAt })
    .from(profiles)
    .where(eq(profiles.userId, userId))
    .limit(1);

  const [replies, mentions, likes, lives] = await Promise.all([
    db.all<ReplyRow>(sql`
      SELECT r.*, pr.display_name AS name, pr.handle AS handle, pr.avatar_media_id AS avatar
      FROM (
        SELECT c.id, c.post_id, c.body, c.created_at, c.author_id, 0 AS to_comment
        FROM posts p
        JOIN comments c ON c.post_id = p.id AND c.parent_comment_id IS NULL
        WHERE p.author_id = ${userId} AND p.deleted_at IS NULL
          AND c.deleted_at IS NULL AND c.author_id <> ${userId}
        UNION ALL
        SELECT c.id, c.post_id, c.body, c.created_at, c.author_id, 1 AS to_comment
        FROM comments mine
        JOIN comments c ON c.post_id = mine.post_id AND c.parent_comment_id = mine.id
        JOIN posts p ON p.id = c.post_id AND p.deleted_at IS NULL
        WHERE mine.author_id = ${userId} AND mine.deleted_at IS NULL
          AND c.deleted_at IS NULL AND c.author_id <> ${userId}
      ) r
      LEFT JOIN profiles pr ON pr.user_id = r.author_id
      WHERE ${notSuspended("r.author_id")}
      ORDER BY r.created_at DESC, r.id DESC
      LIMIT ${MAX_NOTICES}
    `),
    db.all<MentionRow>(sql`
      SELECT m.id, m.post_id, m.comment_id, m.created_at,
        CASE WHEN c.id IS NULL THEN p.body ELSE c.body END AS body,
        a.user_id AS author_id, a.display_name AS name, a.handle, a.avatar_media_id AS avatar
      FROM mentions m
      JOIN posts p ON p.id = m.post_id AND p.deleted_at IS NULL
      LEFT JOIN comments c ON c.id = m.comment_id
      LEFT JOIN comments parent ON parent.id = c.parent_comment_id
      JOIN profiles a
        ON a.user_id = CASE WHEN m.comment_id IS NULL THEN p.author_id ELSE c.author_id END
      WHERE m.user_id = ${userId} AND a.user_id <> ${userId}
        AND c.deleted_at IS NULL
        -- Resposta para a pessoa ja gera aviso: nao avisa duas vezes.
        AND (c.id IS NULL OR coalesce(parent.author_id, CASE WHEN c.parent_comment_id IS NULL THEN p.author_id END, '') <> ${userId})
        AND ${notSuspended("a.user_id")}
      ORDER BY m.created_at DESC, m.id DESC
      LIMIT ${MAX_NOTICES}
    `),
    db.all<LikeRow>(sql`
      SELECT g.*, pr.display_name AS name, pr.handle AS handle, pr.avatar_media_id AS avatar
      FROM (
        SELECT t.*, l.user_id,
          count(*) OVER (PARTITION BY l.target_type, l.target_id) AS total,
          max(l.created_at) OVER (PARTITION BY l.target_type, l.target_id) AS last_at,
          row_number() OVER (
            PARTITION BY l.target_type, l.target_id
            ORDER BY l.created_at DESC, l.id DESC
          ) AS position
        FROM (
          SELECT 'post' AS target_type, p.id AS target_id, p.id AS post_id, p.body,
            pj.title AS project_title
          FROM posts p
          LEFT JOIN projects pj ON pj.post_id = p.id
          WHERE p.author_id = ${userId} AND p.deleted_at IS NULL
          UNION ALL
          SELECT 'comment', c.id, c.post_id, c.body, NULL
          FROM comments c
          JOIN posts p ON p.id = c.post_id AND p.deleted_at IS NULL
          WHERE c.author_id = ${userId} AND c.deleted_at IS NULL
        ) t
        -- CROSS JOIN prende a ordem: sem ele o banco percorre todas as curtidas.
        CROSS JOIN likes l ON l.target_type = t.target_type AND l.target_id = t.target_id
        WHERE l.user_id <> ${userId} AND ${notSuspended("l.user_id")}
      ) g
      LEFT JOIN profiles pr ON pr.user_id = g.user_id
      WHERE g.position <= ${NAMES_PER_LIKE}
      ORDER BY g.last_at DESC, g.target_id DESC, g.position ASC
      LIMIT ${MAX_NOTICES * NAMES_PER_LIKE}
    `),
    db.all<{
      id: string;
      title: string;
      starts_at: number;
      status: LiveStatus;
      at: number;
    }>(sql`
      SELECT id, title, starts_at, status, coalesce(opened_at, created_at) AS at
      FROM live_sessions
      WHERE status <> 'ended'
      ORDER BY at DESC
      LIMIT 5
    `),
  ]);

  const seenMs = profile?.seenAt?.getTime() ?? 0;
  const base = (id: string, ms: number): NoticeBase => ({
    id,
    at: new Date(ms),
    isNew: ms > seenMs,
  });

  const likeNotices = new Map<string, Extract<Notice, { kind: "like" }>>();
  for (const row of likes) {
    const id = `like:${row.target_type}:${row.target_id}`;
    const actor = actorOf(row.user_id, row);
    const existing = likeNotices.get(id);
    if (existing) {
      existing.actors.push(actor);
      continue;
    }
    likeNotices.set(id, {
      ...base(id, Number(row.last_at)),
      kind: "like",
      actors: [actor],
      total: Number(row.total),
      target: row.target_type,
      postId: row.post_id,
      commentId: row.target_type === "comment" ? row.target_id : null,
      isVote: row.project_title !== null,
      excerpt: row.project_title ?? row.body,
    });
  }

  const notices: Notice[] = [
    ...replies.map((row) => ({
      ...base(`reply:${row.id}`, Number(row.created_at)),
      kind: "reply" as const,
      actor: actorOf(row.author_id, row),
      postId: row.post_id,
      commentId: row.id,
      excerpt: row.body,
      toComment: Number(row.to_comment) === 1,
    })),
    ...mentions.map((row) => ({
      ...base(`mention:${row.id}`, Number(row.created_at)),
      kind: "mention" as const,
      actor: actorOf(row.author_id, row),
      postId: row.post_id,
      commentId: row.comment_id,
      excerpt: row.body,
    })),
    ...likeNotices.values(),
    ...lives.map((row) => ({
      ...base(`live:${row.id}`, Number(row.at)),
      kind: "live" as const,
      liveId: row.id,
      title: row.title,
      startsAt: new Date(Number(row.starts_at)),
      status: row.status,
    })),
    ...(profile
      ? [
          {
            ...base("welcome", profile.createdAt.getTime()),
            kind: "welcome" as const,
          },
        ]
      : []),
  ];

  return notices
    .sort((a, b) => b.at.getTime() - a.at.getTime())
    .slice(0, MAX_NOTICES);
}

export async function countNewNotices(
  db: Database,
  userId: string
): Promise<number> {
  return (await listNotices(db, userId)).filter((notice) => notice.isNew)
    .length;
}

export async function markNoticesSeen(
  db: Database,
  userId: string,
  now: Date = new Date()
): Promise<void> {
  await db
    .update(profiles)
    .set({ noticesSeenAt: now })
    .where(eq(profiles.userId, userId));
}
