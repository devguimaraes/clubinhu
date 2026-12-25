import { and, asc, eq, inArray, isNull, sql } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import { z } from "zod";
import type { Database } from "@/db";
import {
  comments,
  likes,
  mediaAssets,
  mentions,
  posts,
  profiles,
} from "@/db/schema";
import type { MentionRef } from "@/lib/mentions";
import type { MediaStorage } from "@/lib/seams/media-storage";
import { MediaError } from "@/modules/media/errors";
import { verifyUploadedR2Asset } from "@/modules/media/validation";
import { CommunityError } from "./errors";
import { loadCommentMentions, mentionStatements } from "./mentions";
import type { PostMediaItem } from "./posts";
import type { CommunityActor } from "./topics";

export const createCommentInputSchema = z
  .object({
    postId: z.string().trim().min(1, "Publicação obrigatória."),
    parentCommentId: z
      .union([z.string().trim().min(1), z.null()])
      .optional()
      .transform((value) => value ?? null),
    body: z
      .string()
      .trim()
      .max(3000, "O comentário pode ter no máximo 3.000 caracteres.")
      .default(""),
    mediaAssetId: z
      .union([z.string().uuid("Identificador de mídia inválido."), z.null()])
      .optional()
      .transform((value) => value ?? null),
  })
  .superRefine((data, ctx) => {
    if (data.body.length === 0 && data.mediaAssetId === null) {
      ctx.addIssue({
        code: "custom",
        path: ["body"],
        message: "Escreva um comentário ou anexe uma mídia.",
      });
    }
  });

export type CreateCommentInput = z.input<typeof createCommentInputSchema>;

export const updateCommentInputSchema = z.object({
  body: z
    .string()
    .trim()
    .max(3000, "O comentário pode ter no máximo 3.000 caracteres."),
});

export type UpdateCommentInput = z.input<typeof updateCommentInputSchema>;

export interface CommentTreeNode {
  id: string;
  postId: string;
  authorId: string | null;
  author: {
    handle: string | null;
    displayName: string | null;
    avatarMediaId: string | null;
  } | null;
  parentCommentId: string | null;
  rootCommentId: string | null;
  depth: number;
  body: string;
  mentions: MentionRef[];
  isDeleted: boolean;
  editedAt: Date | null;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  media: PostMediaItem | null;
  likeCount: number;
  likedByViewer: boolean;
  replies: CommentTreeNode[];
}

export interface CreateCommentOptions {
  now?: Date;
  mediaStorage?: MediaStorage;
}

export async function createComment(
  db: Database,
  userId: string,
  rawInput: CreateCommentInput,
  options: CreateCommentOptions = {}
): Promise<CommentTreeNode> {
  const now = options.now ?? new Date();
  const parsed = createCommentInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new CommunityError(
      "VALIDATION_ERROR",
      400,
      parsed.error.issues[0]?.message ?? "Dados do comentário inválidos."
    );
  }

  const { postId, parentCommentId, body, mediaAssetId } = parsed.data;

  const [postRow] = await db
    .select({ id: posts.id, deletedAt: posts.deletedAt })
    .from(posts)
    .where(eq(posts.id, postId))
    .limit(1);

  if (!postRow || postRow.deletedAt !== null) {
    throw new CommunityError("NOT_FOUND", 404, "Publicação não encontrada.");
  }

  let rootCommentId: string | null = null;
  let depth = 0;

  if (parentCommentId !== null) {
    const [parent] = await db
      .select({
        id: comments.id,
        postId: comments.postId,
        rootCommentId: comments.rootCommentId,
        depth: comments.depth,
      })
      .from(comments)
      .where(eq(comments.id, parentCommentId))
      .limit(1);

    if (!parent || parent.postId !== postId) {
      throw new CommunityError(
        "NOT_FOUND",
        404,
        "Comentário pai não encontrado nesta publicação."
      );
    }

    rootCommentId = parent.rootCommentId ?? parent.id;
    depth = parent.depth + 1;
  }

  if (mediaAssetId !== null) {
    const [asset] = await db
      .select({
        id: mediaAssets.id,
        ownerUserId: mediaAssets.ownerUserId,
        purpose: mediaAssets.purpose,
        source: mediaAssets.source,
        status: mediaAssets.status,
        storageKey: mediaAssets.storageKey,
        mimeType: mediaAssets.mimeType,
        sizeBytes: mediaAssets.sizeBytes,
      })
      .from(mediaAssets)
      .where(eq(mediaAssets.id, mediaAssetId))
      .limit(1);

    if (
      !asset ||
      asset.ownerUserId !== userId ||
      asset.purpose !== "comment" ||
      asset.status !== "pending"
    ) {
      throw new CommunityError(
        "INVALID_MEDIA",
        400,
        "Mídia inválida ou não pertence à sua conta."
      );
    }

    if (
      options.mediaStorage &&
      asset.source === "r2" &&
      asset.storageKey !== null
    ) {
      try {
        await verifyUploadedR2Asset(options.mediaStorage, {
          id: asset.id,
          purpose: asset.purpose,
          storageKey: asset.storageKey,
          mimeType: asset.mimeType,
          sizeBytes: asset.sizeBytes,
        });
      } catch (error) {
        if (error instanceof MediaError) {
          throw new CommunityError("INVALID_MEDIA", error.status, error.message);
        }
        throw error;
      }
    }
  }

  const commentId = crypto.randomUUID();
  const statements: BatchItem<"sqlite">[] = [
    db.insert(comments).values({
      id: commentId,
      postId,
      authorId: userId,
      parentCommentId,
      rootCommentId,
      depth,
      body,
      editedAt: null,
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
    }),
  ];

  if (mediaAssetId !== null) {
    statements.push(
      db
        .update(mediaAssets)
        .set({
          status: "attached",
          commentId,
          sortOrder: 0,
        })
        .where(
          and(
            eq(mediaAssets.id, mediaAssetId),
            eq(mediaAssets.ownerUserId, userId),
            eq(mediaAssets.purpose, "comment"),
            eq(mediaAssets.status, "pending")
          )
        )
    );
  }

  // Por ultimo: a conferencia da midia usa a posicao no lote.
  statements.push(
    ...(await mentionStatements(db, { postId, commentId }, body, now, {
      isNew: true,
    }))
  );

  const [first, ...rest] = statements;
  if (!first) {
    throw new Error("Failed to build comment batch");
  }
  const results = await db.batch([first, ...rest]);

  if (mediaAssetId !== null) {
    const updateRes = results[1] as { meta?: { changes?: number } } | undefined;
    if (Number(updateRes?.meta?.changes ?? 0) !== 1) {
      await db.delete(comments).where(eq(comments.id, commentId));
      throw new CommunityError(
        "INVALID_MEDIA",
        409,
        "Essa mídia já foi anexada em outro comentário."
      );
    }
  }

  const [authorProfile] = await db
    .select({
      handle: profiles.handle,
      displayName: profiles.displayName,
      avatarMediaId: profiles.avatarMediaId,
    })
    .from(profiles)
    .where(eq(profiles.userId, userId))
    .limit(1);

  let attachedMedia: PostMediaItem | null = null;
  if (mediaAssetId !== null) {
    const [mediaRow] = await db
      .select({
        id: mediaAssets.id,
        source: mediaAssets.source,
        status: mediaAssets.status,
        storageKey: mediaAssets.storageKey,
        externalUrl: mediaAssets.externalUrl,
        mimeType: mediaAssets.mimeType,
        sizeBytes: mediaAssets.sizeBytes,
        width: mediaAssets.width,
        height: mediaAssets.height,
        sortOrder: mediaAssets.sortOrder,
      })
      .from(mediaAssets)
      .where(eq(mediaAssets.id, mediaAssetId))
      .limit(1);
    attachedMedia = mediaRow ?? null;
  }

  return {
    id: commentId,
    postId,
    authorId: userId,
    author: authorProfile ?? {
      handle: null,
      displayName: null,
      avatarMediaId: null,
    },
    parentCommentId,
    rootCommentId,
    depth,
    body,
    mentions: (await loadCommentMentions(db, postId)).get(commentId) ?? [],
    isDeleted: false,
    editedAt: null,
    deletedAt: null,
    createdAt: now,
    updatedAt: now,
    media: attachedMedia,
    likeCount: 0,
    likedByViewer: false,
    replies: [],
  };
}

// Carrega a arvore inteira do post em 1 consulta indexada (+ lotes de midia/likes sem N+1).
export async function listCommentTree(
  db: Database,
  postId: string,
  viewerUserId?: string
): Promise<CommentTreeNode[]> {
  const rows = await db
    .select({
      id: comments.id,
      postId: comments.postId,
      authorId: comments.authorId,
      authorHandle: profiles.handle,
      authorDisplayName: profiles.displayName,
      authorAvatarMediaId: profiles.avatarMediaId,
      parentCommentId: comments.parentCommentId,
      rootCommentId: comments.rootCommentId,
      depth: comments.depth,
      body: comments.body,
      editedAt: comments.editedAt,
      deletedAt: comments.deletedAt,
      createdAt: comments.createdAt,
      updatedAt: comments.updatedAt,
    })
    .from(comments)
    .leftJoin(profiles, eq(profiles.userId, comments.authorId))
    .where(eq(comments.postId, postId))
    .orderBy(asc(comments.createdAt), asc(comments.id));

  if (rows.length === 0) {
    return [];
  }

  const commentIds = rows.map((row) => row.id);

  const [mediaRows, likeCountRows, viewerLikeRows, mentionsByComment] = await Promise.all([
    db
      .select({
        id: mediaAssets.id,
        commentId: mediaAssets.commentId,
        source: mediaAssets.source,
        status: mediaAssets.status,
        storageKey: mediaAssets.storageKey,
        externalUrl: mediaAssets.externalUrl,
        mimeType: mediaAssets.mimeType,
        sizeBytes: mediaAssets.sizeBytes,
        width: mediaAssets.width,
        height: mediaAssets.height,
        sortOrder: mediaAssets.sortOrder,
      })
      .from(mediaAssets)
      .where(
        and(
          inArray(mediaAssets.commentId, commentIds),
          eq(mediaAssets.status, "attached")
        )
      ),
    db
      .select({
        targetId: likes.targetId,
        count: sql<number>`count(*)`,
      })
      .from(likes)
      .where(
        and(
          eq(likes.targetType, "comment"),
          inArray(likes.targetId, commentIds)
        )
      )
      .groupBy(likes.targetId),
    viewerUserId
      ? db
          .select({ targetId: likes.targetId })
          .from(likes)
          .where(
            and(
              eq(likes.userId, viewerUserId),
              eq(likes.targetType, "comment"),
              inArray(likes.targetId, commentIds)
            )
          )
      : Promise.resolve([]),
    loadCommentMentions(db, postId),
  ]);

  const mediaByComment = new Map<string, PostMediaItem>();
  for (const row of mediaRows) {
    if (!row.commentId) {
      continue;
    }
    mediaByComment.set(row.commentId, {
      id: row.id,
      source: row.source,
      status: row.status,
      storageKey: row.storageKey,
      externalUrl: row.externalUrl,
      mimeType: row.mimeType,
      sizeBytes: row.sizeBytes,
      width: row.width,
      height: row.height,
      sortOrder: row.sortOrder,
    });
  }

  const likeCounts = new Map<string, number>();
  for (const row of likeCountRows) {
    likeCounts.set(row.targetId, Number(row.count));
  }
  const viewerLikedSet = new Set(viewerLikeRows.map((row) => row.targetId));

  const nodeById = new Map<string, CommentTreeNode>();
  for (const row of rows) {
    const isDeleted = row.deletedAt !== null;
    nodeById.set(row.id, {
      id: row.id,
      postId: row.postId,
      authorId: isDeleted ? null : row.authorId,
      author: isDeleted
        ? null
        : {
            handle: row.authorHandle,
            displayName: row.authorDisplayName,
            avatarMediaId: row.authorAvatarMediaId,
          },
      parentCommentId: row.parentCommentId,
      rootCommentId: row.rootCommentId,
      depth: row.depth,
      body: isDeleted ? "" : row.body,
      mentions: isDeleted ? [] : (mentionsByComment.get(row.id) ?? []),
      isDeleted,
      editedAt: isDeleted ? null : row.editedAt,
      deletedAt: row.deletedAt,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      media: isDeleted ? null : (mediaByComment.get(row.id) ?? null),
      likeCount: isDeleted ? 0 : (likeCounts.get(row.id) ?? 0),
      likedByViewer: isDeleted ? false : viewerLikedSet.has(row.id),
      replies: [],
    });
  }

  const roots: CommentTreeNode[] = [];
  for (const row of rows) {
    const node = nodeById.get(row.id);
    if (!node) {
      continue;
    }
    if (row.parentCommentId) {
      const parent = nodeById.get(row.parentCommentId);
      if (parent) {
        parent.replies.push(node);
        continue;
      }
    }
    roots.push(node);
  }

  return roots;
}

export async function updateComment(
  db: Database,
  userId: string,
  commentId: string,
  rawInput: UpdateCommentInput,
  now: Date = new Date()
): Promise<{ id: string; body: string; editedAt: Date }> {
  const parsed = updateCommentInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new CommunityError(
      "VALIDATION_ERROR",
      400,
      parsed.error.issues[0]?.message ?? "Comentário inválido."
    );
  }

  const [existing] = await db
    .select({
      id: comments.id,
      postId: comments.postId,
      authorId: comments.authorId,
      deletedAt: comments.deletedAt,
    })
    .from(comments)
    .where(eq(comments.id, commentId))
    .limit(1);

  if (!existing || existing.deletedAt !== null) {
    throw new CommunityError("NOT_FOUND", 404, "Comentário não encontrado.");
  }

  if (existing.authorId !== userId) {
    throw new CommunityError(
      "FORBIDDEN",
      403,
      "Você só pode editar seus próprios comentários."
    );
  }

  if (parsed.data.body.length === 0) {
    const [mediaRow] = await db
      .select({ id: mediaAssets.id })
      .from(mediaAssets)
      .where(
        and(
          eq(mediaAssets.commentId, commentId),
          eq(mediaAssets.status, "attached")
        )
      )
      .limit(1);
    if (!mediaRow) {
      throw new CommunityError(
        "VALIDATION_ERROR",
        400,
        "O comentário precisa ter texto ou uma mídia."
      );
    }
  }

  await db.batch([
    db
      .update(comments)
      .set({
        body: parsed.data.body,
        editedAt: now,
        updatedAt: now,
      })
      .where(and(eq(comments.id, commentId), isNull(comments.deletedAt))),
    ...(await mentionStatements(
      db,
      { postId: existing.postId, commentId },
      parsed.data.body,
      now
    )),
  ]);

  return { id: commentId, body: parsed.data.body, editedAt: now };
}

export async function deleteComment(
  db: Database,
  actor: CommunityActor,
  commentId: string,
  now: Date = new Date()
): Promise<{
  deleted: true;
  mode: "deleted" | "tombstoned";
  markedMediaCount: number;
}> {
  const [existing] = await db
    .select({
      id: comments.id,
      authorId: comments.authorId,
      deletedAt: comments.deletedAt,
    })
    .from(comments)
    .where(eq(comments.id, commentId))
    .limit(1);

  if (!existing || existing.deletedAt !== null) {
    throw new CommunityError("NOT_FOUND", 404, "Comentário não encontrado.");
  }

  if (existing.authorId !== actor.userId && actor.role !== "admin") {
    throw new CommunityError(
      "FORBIDDEN",
      403,
      "Você não tem permissão para apagar este comentário."
    );
  }

  const [childRow, mediaRows] = await Promise.all([
    db
      .select({ id: comments.id })
      .from(comments)
      .where(eq(comments.parentCommentId, commentId))
      .limit(1),
    db
      .select({ id: mediaAssets.id })
      .from(mediaAssets)
      .where(eq(mediaAssets.commentId, commentId)),
  ]);

  const hasChildren = Boolean(childRow[0]);
  const statements: BatchItem<"sqlite">[] = [];

  if (mediaRows.length > 0) {
    statements.push(
      db
        .update(mediaAssets)
        .set({
          status: "pending_delete",
          commentId: null,
        })
        .where(inArray(mediaAssets.id, mediaRows.map((m) => m.id)))
    );
  }

  statements.push(
    db
      .delete(likes)
      .where(
        and(eq(likes.targetType, "comment"), eq(likes.targetId, commentId))
      ),
    db.delete(mentions).where(eq(mentions.commentId, commentId))
  );

  if (hasChildren) {
    statements.push(
      db
        .update(comments)
        .set({
          authorId: null,
          body: "",
          editedAt: null,
          deletedAt: now,
          updatedAt: now,
        })
        .where(eq(comments.id, commentId))
    );
  } else {
    statements.push(db.delete(comments).where(eq(comments.id, commentId)));
  }

  const [first, ...rest] = statements;
  if (first) {
    await db.batch([first, ...rest]);
  }

  return {
    deleted: true,
    mode: hasChildren ? "tombstoned" : "deleted",
    markedMediaCount: mediaRows.length,
  };
}
