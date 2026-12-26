import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import type { Database } from "@/db";
import { LIKE_TARGET_TYPES } from "@/db/constants";
import { comments, likes, posts, projects } from "@/db/schema";
import { CommunityError } from "./errors";

export const toggleLikeInputSchema = z.object({
  targetType: z.enum(LIKE_TARGET_TYPES),
  targetId: z.string().trim().min(1, "Alvo da curtida obrigatório."),
});

export type ToggleLikeInput = z.input<typeof toggleLikeInputSchema>;

export async function toggleLike(
  db: Database,
  userId: string,
  rawInput: ToggleLikeInput,
  now: Date = new Date()
): Promise<{ liked: boolean; count: number }> {
  const parsed = toggleLikeInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new CommunityError(
      "VALIDATION_ERROR",
      400,
      parsed.error.issues[0]?.message ?? "Curtida inválida."
    );
  }

  const { targetType, targetId } = parsed.data;

  if (targetType === "post") {
    const [target] = await db
      .select({
        authorId: posts.authorId,
        deletedAt: posts.deletedAt,
        projectId: projects.postId,
      })
      .from(posts)
      .leftJoin(projects, eq(projects.postId, posts.id))
      .where(eq(posts.id, targetId))
      .limit(1);
    if (!target || target.deletedAt !== null) {
      throw new CommunityError("NOT_FOUND", 404, "Publicação não encontrada.");
    }
    // Em um Project a curtida e o voto, e ninguem vota no proprio.
    if (target.projectId !== null && target.authorId === userId) {
      throw new CommunityError(
        "FORBIDDEN",
        403,
        "Você não pode votar no seu próprio projeto."
      );
    }
  } else {
    const [target] = await db
      .select({ id: comments.id, deletedAt: comments.deletedAt })
      .from(comments)
      .where(eq(comments.id, targetId))
      .limit(1);
    if (!target || target.deletedAt !== null) {
      throw new CommunityError("NOT_FOUND", 404, "Comentário não encontrado.");
    }
  }

  const removed = await db
    .delete(likes)
    .where(
      and(
        eq(likes.userId, userId),
        eq(likes.targetType, targetType),
        eq(likes.targetId, targetId)
      )
    )
    .returning({ id: likes.id });

  let liked: boolean;
  if (removed.length > 0) {
    liked = false;
  } else {
    await db
      .insert(likes)
      .values({
        id: crypto.randomUUID(),
        userId,
        targetType,
        targetId,
        createdAt: now,
      })
      .onConflictDoNothing({
        target: [likes.userId, likes.targetType, likes.targetId],
      });
    liked = true;
  }

  const [countRow] = await db
    .select({ count: sql<number>`count(*)` })
    .from(likes)
    .where(and(eq(likes.targetType, targetType), eq(likes.targetId, targetId)));

  return {
    liked,
    count: Number(countRow?.count ?? 0),
  };
}
