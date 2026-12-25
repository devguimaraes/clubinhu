import { and, asc, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import type { Database } from "@/db";
import { mentions, profiles } from "@/db/schema";
import { extractHandles, type MentionRef } from "@/lib/mentions";

const PROFILE_NOT_SUSPENDED_SQL = sql`NOT EXISTS (
  SELECT 1
  FROM suspensions s
  WHERE s.user_id = ${profiles.userId}
    AND s.active = 1
)`;

interface MentionTarget {
  postId: string;
  commentId: string | null;
}

/**
 * Comandos que deixam as mencoes iguais ao texto. Quem ja estava la continua
 * com a data antiga, entao editar nao avisa a mesma pessoa de novo.
 */
export async function mentionStatements(
  db: Database,
  { postId, commentId }: MentionTarget,
  body: string,
  now: Date,
  { isNew = false }: { isNew?: boolean } = {}
): Promise<BatchItem<"sqlite">[]> {
  const handles = extractHandles(body);
  const existing = isNew
    ? []
    : await db
        .select({ id: mentions.id, handle: mentions.handle })
        .from(mentions)
        .where(
          and(
            eq(mentions.postId, postId),
            commentId === null
              ? isNull(mentions.commentId)
              : eq(mentions.commentId, commentId)
          )
        );

  const removed = existing.filter((row) => !handles.includes(row.handle));
  const known = new Set(existing.map((row) => row.handle));
  const added = handles.filter((handle) => !known.has(handle));
  const people =
    added.length > 0
      ? await db
          .select({ userId: profiles.userId, handle: profiles.handle })
          .from(profiles)
          .where(
            and(inArray(profiles.handle, added), PROFILE_NOT_SUSPENDED_SQL)
          )
      : [];

  const statements: BatchItem<"sqlite">[] = [];
  if (removed.length > 0) {
    statements.push(
      db.delete(mentions).where(
        inArray(
          mentions.id,
          removed.map((row) => row.id)
        )
      )
    );
  }
  for (const person of people) {
    statements.push(
      db
        .insert(mentions)
        .values({
          id: `${commentId ?? postId}:${person.userId}`,
          userId: person.userId,
          postId,
          commentId,
          handle: person.handle,
          createdAt: now,
        })
        .onConflictDoNothing()
    );
  }
  return statements;
}

const mentionColumns = {
  postId: mentions.postId,
  commentId: mentions.commentId,
  written: mentions.handle,
  handle: profiles.handle,
};

function groupMentions(
  rows: readonly (MentionRef & MentionTarget)[]
): Map<string, MentionRef[]> {
  const byTarget = new Map<string, MentionRef[]>();
  for (const { postId, commentId, written, handle } of rows) {
    const key = commentId ?? postId;
    const list = byTarget.get(key) ?? [];
    list.push({ written, handle });
    byTarget.set(key, list);
  }
  return byTarget;
}

export async function loadPostMentions(
  db: Database,
  postIds: readonly string[]
): Promise<Map<string, MentionRef[]>> {
  return groupMentions(
    await db
      .select(mentionColumns)
      .from(mentions)
      .innerJoin(profiles, eq(profiles.userId, mentions.userId))
      .where(
        and(
          inArray(mentions.postId, [...postIds]),
          isNull(mentions.commentId),
          PROFILE_NOT_SUSPENDED_SQL
        )
      )
      .orderBy(asc(mentions.id))
  );
}

export async function loadCommentMentions(
  db: Database,
  postId: string
): Promise<Map<string, MentionRef[]>> {
  return groupMentions(
    await db
      .select(mentionColumns)
      .from(mentions)
      .innerJoin(profiles, eq(profiles.userId, mentions.userId))
      .where(
        and(
          eq(mentions.postId, postId),
          isNotNull(mentions.commentId),
          PROFILE_NOT_SUSPENDED_SQL
        )
      )
      .orderBy(asc(mentions.id))
  );
}
