import { eq, sql } from "drizzle-orm";
import type { Database } from "@/db";
import type { GoalOutcome, LikeTargetType, LiveStatus } from "@/db/constants";
import { notSuspended } from "@/db/filters";
import { profiles } from "@/db/schema";
import {
  closingReminderMs,
  goalMonth,
  goalWeek,
  shiftMonth,
  weekReminderMs,
} from "@/lib/goal-month";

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
    | ({ kind: "goal"; actor: NoticeActor; month: string } & GoalEvent)
    | {
        kind: "goalReminder";
        month: string;
        /** O mes acabou e falta dizer como terminou. Senao, falta a semana. */
        isClosing: boolean;
        excerpt: string;
      }
    | { kind: "welcome" }
  );

/** O que a outra pessoa fez no convite ou na dupla. */
type GoalEvent =
  | { event: "invited" | "accepted" | "declined" | "left" }
  | { event: "checkedIn"; excerpt: string }
  | { event: "closed"; outcome: GoalOutcome };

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

interface GoalPairRow {
  id: string;
  month: string;
  by_me: number;
  other_id: string;
  created_at: number;
  accepted_at: number | null;
  ended_at: number | null;
  ended_by_id: string | null;
  name: string | null;
  handle: string | null;
  avatar: string | null;
  outcome: GoalOutcome | null;
  closed_at: number | null;
  week: number | null;
  note: string | null;
  checked_at: number | null;
}

interface OpenGoalRow {
  id: string;
  month: string;
  body: string;
  created_at: number;
  is_checked: number;
}

const actorOf = (
  id: string,
  row: { name: string | null; handle: string | null; avatar: string | null }
): NoticeActor => ({
  id,
  name: row.name ?? "Membro",
  handle: row.handle,
  avatarMediaId: row.avatar,
});

/** O que aconteceu com um convite ou uma dupla, do lado de quem recebe o aviso. */
function goalEvents(
  row: GoalPairRow,
  currentMonth: string
): { id: string; at: number; event: GoalEvent }[] {
  const byMe = Number(row.by_me) === 1;
  if (row.ended_at !== null) {
    // Quem terminou ja sabe.
    if (row.ended_by_id !== row.other_id) {
      return [];
    }
    if (row.accepted_at !== null) {
      return [{ id: "left", at: row.ended_at, event: { event: "left" } }];
    }
    return byMe
      ? [{ id: "declined", at: row.ended_at, event: { event: "declined" } }]
      : [];
  }
  if (row.accepted_at === null) {
    return byMe || row.month < currentMonth
      ? []
      : [{ id: "invited", at: row.created_at, event: { event: "invited" } }];
  }
  return [
    ...(byMe
      ? [
          {
            id: "accepted",
            at: row.accepted_at,
            event: { event: "accepted" as const },
          },
        ]
      : []),
    ...(row.checked_at !== null && row.note !== null
      ? [
          {
            id: `week-${row.week}`,
            at: row.checked_at,
            event: { event: "checkedIn" as const, excerpt: row.note },
          },
        ]
      : []),
    ...(row.closed_at !== null && row.outcome !== null
      ? [
          {
            id: "closed",
            at: row.closed_at,
            event: { event: "closed" as const, outcome: row.outcome },
          },
        ]
      : []),
  ];
}

/** Quando a semana, ou o fim do mes, passa a pedir uma resposta. */
function goalReminderMs(row: OpenGoalRow, now: Date): number | null {
  const isCurrent = row.month === goalMonth(now);
  const at = isCurrent
    ? weekReminderMs(row.month, goalWeek(now))
    : closingReminderMs(row.month);
  const isDue = at <= now.getTime() && Number(row.created_at) < at;
  return isDue && !(isCurrent && Number(row.is_checked) === 1) ? at : null;
}

/**
 * Os avisos nao tem tabela propria: saem do que ja existe (comentarios,
 * mencoes, curtidas, metas e lives). Assim, apagou o comentario, o aviso some
 * junto.
 */
export async function listNotices(
  db: Database,
  userId: string,
  now: Date = new Date()
): Promise<Notice[]> {
  const currentMonth = goalMonth(now);
  const lastMonth = shiftMonth(currentMonth, -1);
  const [profile] = await db
    .select({ seenAt: profiles.noticesSeenAt, createdAt: profiles.createdAt })
    .from(profiles)
    .where(eq(profiles.userId, userId))
    .limit(1);

  const [replies, mentions, likes, lives, pairs, openGoals] = await Promise.all([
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
    db.all<GoalPairRow>(sql`
      SELECT r.*, p.display_name AS name, p.handle, p.avatar_media_id AS avatar,
        g.outcome, g.closed_at,
        c.week, c.note, c.created_at AS checked_at
      FROM (
        SELECT id, month, 1 AS by_me, invitee_id AS other_id,
          created_at, accepted_at, ended_at, ended_by_id
        FROM goal_pairs WHERE inviter_id = ${userId} AND month >= ${lastMonth}
        UNION ALL
        SELECT id, month, 0, inviter_id, created_at, accepted_at, ended_at, ended_by_id
        FROM goal_pairs WHERE invitee_id = ${userId} AND month >= ${lastMonth}
      ) r
      JOIN profiles p ON p.user_id = r.other_id
      LEFT JOIN goals g ON g.user_id = r.other_id AND g.month = r.month
      LEFT JOIN goal_check_ins c ON c.goal_id = g.id
        AND c.week = (SELECT max(week) FROM goal_check_ins WHERE goal_id = g.id)
      WHERE ${notSuspended("r.other_id")}
    `),
    db.all<OpenGoalRow>(sql`
      SELECT g.id, g.month, g.body, g.created_at, EXISTS (
        SELECT 1 FROM goal_check_ins c
        WHERE c.goal_id = g.id AND c.week = ${goalWeek(now)}
      ) AS is_checked
      FROM goals g
      WHERE g.user_id = ${userId} AND g.month IN (${lastMonth}, ${currentMonth})
        AND g.outcome IS NULL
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
    ...pairs.flatMap((row) =>
      goalEvents(row, currentMonth).map(({ id, at, event }) => ({
        ...base(`goal:${row.id}:${id}`, Number(at)),
        kind: "goal" as const,
        actor: actorOf(row.other_id, row),
        month: row.month,
        ...event,
      }))
    ),
    ...openGoals.flatMap((row) => {
      const at = goalReminderMs(row, now);
      return at === null
        ? []
        : [
            {
              ...base(`goal-reminder:${row.id}:${at}`, at),
              kind: "goalReminder" as const,
              month: row.month,
              isClosing: row.month !== currentMonth,
              excerpt: row.body,
            },
          ];
    }),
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
  userId: string,
  now: Date = new Date()
): Promise<number> {
  return (await listNotices(db, userId, now)).filter((notice) => notice.isNew)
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
