import { and, eq, getTableColumns, inArray, or } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import type { Database } from "@/db";
import {
  accounts,
  comments,
  directMessages,
  goalCheckIns,
  goalPairs,
  goals,
  likes,
  liveChatMessages,
  liveReminders,
  mediaAssets,
  memberBlocks,
  mentions,
  messageReports,
  posts,
  profiles,
  projects,
  reports,
  savedPosts,
  sessions,
  users,
  waitlistEntries,
  wordPlays,
} from "@/db/schema";
import type { MediaStorage } from "@/lib/seams/media-storage";

const D1_IN_CHUNK_SIZE = 50;

function chunkArray<T>(items: readonly T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

export interface ExportedMediaAssetMetadata {
  id: string;
  purpose: typeof mediaAssets.$inferSelect.purpose;
  source: typeof mediaAssets.$inferSelect.source;
  postId: string | null;
  commentId: string | null;
  externalUrl: string | null;
  mimeType: typeof mediaAssets.$inferSelect.mimeType;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  sortOrder: number;
  status: typeof mediaAssets.$inferSelect.status;
  createdAt: Date;
}

/** Sem a copia do texto, que e de outra pessoa. */
type ExportedMessageReport = Pick<
  typeof messageReports.$inferSelect,
  | "id"
  | "targetType"
  | "messageId"
  | "reasonCategory"
  | "details"
  | "status"
  | "createdAt"
>;

export interface UserDataExport {
  exportedAt: string;
  user: {
    id: string;
    name: string;
    email: string;
    emailVerified: boolean;
    image: string | null;
    role: string;
    invitedByInvitationId: string | null;
    createdAt: Date;
    updatedAt: Date;
  };
  profile: typeof profiles.$inferSelect | null;
  posts: (typeof posts.$inferSelect)[];
  projects: (typeof projects.$inferSelect)[];
  comments: (typeof comments.$inferSelect)[];
  likes: (typeof likes.$inferSelect)[];
  reports: (typeof reports.$inferSelect)[];
  mediaAssets: ExportedMediaAssetMetadata[];
  savedPosts: (typeof savedPosts.$inferSelect)[];
  liveReminders: (typeof liveReminders.$inferSelect)[];
  liveChatMessages: (typeof liveChatMessages.$inferSelect)[];
  mentions: (typeof mentions.$inferSelect)[];
  wordPlays: (typeof wordPlays.$inferSelect)[];
  /** So as que a pessoa escreveu: as recebidas sao de quem mandou. */
  directMessages: (typeof directMessages.$inferSelect)[];
  memberBlocks: (typeof memberBlocks.$inferSelect)[];
  messageReports: ExportedMessageReport[];
  goals: (typeof goals.$inferSelect)[];
  goalCheckIns: (typeof goalCheckIns.$inferSelect)[];
  /** Convites e duplas, dos dois lados. A meta da outra pessoa fica de fora. */
  goalPairs: (typeof goalPairs.$inferSelect)[];
  waitlistEntry: { name: string; email: string; createdAt: Date } | null;
}

export interface LgpdDeletionResult {
  deleted: boolean;
  deletedPostsCount: number;
  deletedCommentsCount: number;
  tombstonedCommentsCount: number;
  markedMediaCount: number;
  deletedR2ObjectsCount: number;
  pendingR2RetryCount: number;
}

export async function exportUserData(
  db: Database,
  userId: string,
  now: Date = new Date()
): Promise<UserDataExport | null> {
  const [userRow] = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      emailVerified: users.emailVerified,
      image: users.image,
      role: users.role,
      invitedByInvitationId: users.invitedByInvitationId,
      createdAt: users.createdAt,
      updatedAt: users.updatedAt,
    })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  if (!userRow) {
    return null;
  }

  const [
    profileRows,
    postRows,
    commentRows,
    likeRows,
    reportRows,
    mediaRows,
    waitlistRows,
    savedRows,
    reminderRows,
    chatRows,
    mentionRows,
    projectRows,
    wordRows,
    messageRows,
    blockRows,
    messageReportRows,
    goalRows,
    checkInRows,
    pairRows,
  ] = await Promise.all([
      db
        .select()
        .from(profiles)
        .where(eq(profiles.userId, userId))
        .limit(1),
      db.select().from(posts).where(eq(posts.authorId, userId)),
      db.select().from(comments).where(eq(comments.authorId, userId)),
      db.select().from(likes).where(eq(likes.userId, userId)),
      db.select().from(reports).where(eq(reports.reporterUserId, userId)),
      // LGPD Art. 18: apenas metadados do registro, sem storageKey interno nem URLs assinadas.
      db
        .select({
          id: mediaAssets.id,
          purpose: mediaAssets.purpose,
          source: mediaAssets.source,
          postId: mediaAssets.postId,
          commentId: mediaAssets.commentId,
          externalUrl: mediaAssets.externalUrl,
          mimeType: mediaAssets.mimeType,
          sizeBytes: mediaAssets.sizeBytes,
          width: mediaAssets.width,
          height: mediaAssets.height,
          sortOrder: mediaAssets.sortOrder,
          status: mediaAssets.status,
          createdAt: mediaAssets.createdAt,
        })
        .from(mediaAssets)
        .where(eq(mediaAssets.ownerUserId, userId)),
      db
        .select({
          name: waitlistEntries.name,
          email: waitlistEntries.email,
          createdAt: waitlistEntries.createdAt,
        })
        .from(waitlistEntries)
        .where(eq(waitlistEntries.email, userRow.email.toLowerCase()))
        .limit(1),
      db.select().from(savedPosts).where(eq(savedPosts.userId, userId)),
      db.select().from(liveReminders).where(eq(liveReminders.userId, userId)),
      db
        .select()
        .from(liveChatMessages)
        .where(eq(liveChatMessages.authorId, userId)),
      db.select().from(mentions).where(eq(mentions.userId, userId)),
      db
        .select(getTableColumns(projects))
        .from(projects)
        .innerJoin(posts, eq(posts.id, projects.postId))
        .where(eq(posts.authorId, userId)),
      db.select().from(wordPlays).where(eq(wordPlays.userId, userId)),
      db
        .select()
        .from(directMessages)
        .where(eq(directMessages.authorId, userId)),
      db.select().from(memberBlocks).where(eq(memberBlocks.blockerId, userId)),
      db
        .select({
          id: messageReports.id,
          targetType: messageReports.targetType,
          messageId: messageReports.messageId,
          reasonCategory: messageReports.reasonCategory,
          details: messageReports.details,
          status: messageReports.status,
          createdAt: messageReports.createdAt,
        })
        .from(messageReports)
        .where(eq(messageReports.reporterUserId, userId)),
      db.select().from(goals).where(eq(goals.userId, userId)),
      db
        .select(getTableColumns(goalCheckIns))
        .from(goalCheckIns)
        .innerJoin(goals, eq(goals.id, goalCheckIns.goalId))
        .where(eq(goals.userId, userId)),
      db
        .select()
        .from(goalPairs)
        .where(
          or(eq(goalPairs.inviterId, userId), eq(goalPairs.inviteeId, userId))
        ),
    ]);

  return {
    exportedAt: now.toISOString(),
    user: userRow,
    profile: profileRows[0] ?? null,
    posts: postRows,
    projects: projectRows,
    comments: commentRows,
    likes: likeRows,
    reports: reportRows,
    mediaAssets: mediaRows,
    savedPosts: savedRows,
    liveReminders: reminderRows,
    liveChatMessages: chatRows,
    mentions: mentionRows,
    wordPlays: wordRows,
    directMessages: messageRows,
    memberBlocks: blockRows,
    messageReports: messageReportRows,
    goals: goalRows,
    goalCheckIns: checkInRows,
    goalPairs: pairRows,
    waitlistEntry: waitlistRows[0] ?? null,
  };
}

interface CommentTreeNode {
  id: string;
  parentCommentId: string | null;
  authorId: string | null;
  deletedAt: Date | null;
}

function partitionUserCommentsForLgpd(
  userId: string,
  allPostComments: readonly CommentTreeNode[]
): { leafDeleteIds: string[]; tombstoneIds: string[] } {
  const userCommentIds = new Set<string>();
  const childrenByParent = new Map<string, string[]>();

  for (const comment of allPostComments) {
    if (comment.authorId === userId) {
      userCommentIds.add(comment.id);
    }
    if (comment.parentCommentId !== null) {
      const list = childrenByParent.get(comment.parentCommentId);
      if (list) {
        list.push(comment.id);
      } else {
        childrenByParent.set(comment.parentCommentId, [comment.id]);
      }
    }
  }

  // Ponto fixo: mantem como tombstone qualquer comentario do usuario que possua
  // descendentes pertencentes a outros membros (ou tombstones ja existentes).
  const keepAsTombstone = new Set<string>();
  let changed = true;
  while (changed) {
    changed = false;
    for (const id of userCommentIds) {
      if (keepAsTombstone.has(id)) {
        continue;
      }
      const children = childrenByParent.get(id) ?? [];
      const hasPreservedChild = children.some(
        (childId) => !userCommentIds.has(childId) || keepAsTombstone.has(childId)
      );
      if (hasPreservedChild) {
        keepAsTombstone.add(id);
        changed = true;
      }
    }
  }

  const leafDeleteIds: string[] = [];
  const tombstoneIds: string[] = [];
  for (const id of userCommentIds) {
    if (keepAsTombstone.has(id)) {
      tombstoneIds.push(id);
    } else {
      leafDeleteIds.push(id);
    }
  }

  return { leafDeleteIds, tombstoneIds };
}

// Exclusao definitiva LGPD (ADR-0006):
// 1. Desvincula e marca media_assets como pending_delete (sem CASCADE)
// 2. Apaga comentarios folha; converte comentarios com respostas em tombstone anonimo
// 3. Remove Profile, Posts (disparando trg_posts_fts_delete), Sessions, Accounts e User
//    sem tocar em access_logs
// 4. Dispara limpeza best-effort dos objetos source='r2' no MediaStorage
export async function deleteUserAccountLgpd(
  db: Database,
  mediaStorage: MediaStorage,
  userId: string,
  now: Date = new Date()
): Promise<LgpdDeletionResult> {
  const [userRow] = await db
    .select({ id: users.id, email: users.email })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  if (!userRow) {
    return {
      deleted: false,
      deletedPostsCount: 0,
      deletedCommentsCount: 0,
      tombstonedCommentsCount: 0,
      markedMediaCount: 0,
      deletedR2ObjectsCount: 0,
      pendingR2RetryCount: 0,
    };
  }

  const userPostRows = await db
    .select({ id: posts.id })
    .from(posts)
    .where(eq(posts.authorId, userId));
  const userPostIds = userPostRows.map((row) => row.id);
  const userPostIdSet = new Set(userPostIds);

  const userCommentRows = await db
    .select({ id: comments.id, postId: comments.postId })
    .from(comments)
    .where(eq(comments.authorId, userId));

  // Comentarios feitos em posts de outros usuarios precisam de analise da arvore.
  const otherPostIds = Array.from(
    new Set(
      userCommentRows
        .map((row) => row.postId)
        .filter((postId) => !userPostIdSet.has(postId))
    )
  );

  const commentsOnOtherPosts: CommentTreeNode[] = [];
  for (const chunk of chunkArray(otherPostIds, D1_IN_CHUNK_SIZE)) {
    const rows = await db
      .select({
        id: comments.id,
        parentCommentId: comments.parentCommentId,
        authorId: comments.authorId,
        deletedAt: comments.deletedAt,
      })
      .from(comments)
      .where(inArray(comments.postId, chunk));
    commentsOnOtherPosts.push(...rows);
  }

  const { leafDeleteIds, tombstoneIds } = partitionUserCommentsForLgpd(
    userId,
    commentsOnOtherPosts
  );

  // Comentarios de terceiros dentro dos posts do proprio usuario tambem serao removidos em cascata.
  const commentsOnUserPostsIds: string[] = [];
  for (const chunk of chunkArray(userPostIds, D1_IN_CHUNK_SIZE)) {
    const rows = await db
      .select({ id: comments.id })
      .from(comments)
      .where(inArray(comments.postId, chunk));
    commentsOnUserPostsIds.push(...rows.map((r) => r.id));
  }

  const affectedCommentIds = Array.from(
    new Set([
      ...userCommentRows.map((r) => r.id),
      ...commentsOnUserPostsIds,
    ])
  );

  // Coleta todos os media_assets afetados para outbox pending_delete.
  const mediaToDeleteMap = new Map<
    string,
    { id: string; source: "r2" | "giphy"; storageKey: string | null }
  >();

  const ownerMedia = await db
    .select({
      id: mediaAssets.id,
      source: mediaAssets.source,
      storageKey: mediaAssets.storageKey,
    })
    .from(mediaAssets)
    .where(eq(mediaAssets.ownerUserId, userId));
  for (const item of ownerMedia) {
    mediaToDeleteMap.set(item.id, item);
  }

  for (const chunk of chunkArray(userPostIds, D1_IN_CHUNK_SIZE)) {
    const rows = await db
      .select({
        id: mediaAssets.id,
        source: mediaAssets.source,
        storageKey: mediaAssets.storageKey,
      })
      .from(mediaAssets)
      .where(inArray(mediaAssets.postId, chunk));
    for (const item of rows) {
      mediaToDeleteMap.set(item.id, item);
    }
  }

  for (const chunk of chunkArray(affectedCommentIds, D1_IN_CHUNK_SIZE)) {
    const rows = await db
      .select({
        id: mediaAssets.id,
        source: mediaAssets.source,
        storageKey: mediaAssets.storageKey,
      })
      .from(mediaAssets)
      .where(inArray(mediaAssets.commentId, chunk));
    for (const item of rows) {
      mediaToDeleteMap.set(item.id, item);
    }
  }

  const allMediaIds = Array.from(mediaToDeleteMap.keys());
  const r2Assets = Array.from(mediaToDeleteMap.values()).filter(
    (asset): asset is { id: string; source: "r2"; storageKey: string } =>
      asset.source === "r2" && asset.storageKey !== null
  );
  const giphyAssetIds = Array.from(mediaToDeleteMap.values())
    .filter((asset) => asset.source === "giphy")
    .map((asset) => asset.id);

  // Batch atomico no D1 (unica transacao SQLite).
  const batchStatements: BatchItem<"sqlite">[] = [];

  for (const chunk of chunkArray(allMediaIds, D1_IN_CHUNK_SIZE)) {
    batchStatements.push(
      db
        .update(mediaAssets)
        .set({
          status: "pending_delete",
          ownerUserId: null,
          postId: null,
          commentId: null,
        })
        .where(inArray(mediaAssets.id, chunk))
    );
  }

  for (const chunk of chunkArray(tombstoneIds, D1_IN_CHUNK_SIZE)) {
    batchStatements.push(
      db
        .update(comments)
        .set({
          authorId: null,
          body: "",
          editedAt: null,
          deletedAt: now,
          updatedAt: now,
        })
        .where(inArray(comments.id, chunk)),
      db.delete(mentions).where(inArray(mentions.commentId, chunk))
    );
  }

  for (const chunk of chunkArray(leafDeleteIds, D1_IN_CHUNK_SIZE)) {
    batchStatements.push(
      db.delete(comments).where(inArray(comments.id, chunk))
    );
  }

  // Remove likes do usuario em posts/comentarios e likes em posts do proprio usuario.
  batchStatements.push(db.delete(likes).where(eq(likes.userId, userId)));
  for (const chunk of chunkArray(userPostIds, D1_IN_CHUNK_SIZE)) {
    batchStatements.push(
      db
        .delete(likes)
        .where(
          and(eq(likes.targetType, "post"), inArray(likes.targetId, chunk))
        )
    );
  }

  const deletedCommentIdsForLikes = Array.from(
    new Set([...leafDeleteIds, ...commentsOnUserPostsIds])
  );
  for (const chunk of chunkArray(deletedCommentIdsForLikes, D1_IN_CHUNK_SIZE)) {
    batchStatements.push(
      db
        .delete(likes)
        .where(
          and(eq(likes.targetType, "comment"), inArray(likes.targetId, chunk))
        )
    );
  }

  batchStatements.push(
    db.delete(profiles).where(eq(profiles.userId, userId))
  );

  batchStatements.push(
    db
      .delete(waitlistEntries)
      .where(eq(waitlistEntries.email, userRow.email.toLowerCase()))
  );

  // DELETE FROM posts dispara trg_posts_fts_delete (com recursive_triggers = 0).
  batchStatements.push(db.delete(posts).where(eq(posts.authorId, userId)));
  batchStatements.push(db.delete(sessions).where(eq(sessions.userId, userId)));
  batchStatements.push(db.delete(accounts).where(eq(accounts.userId, userId)));
  // Projetos, salvos, mencoes, lembretes, conversas, metas e mensagens de live
  // saem em cascata com o User.
  // Nao toca em access_logs (retencao legal de 6 meses).
  batchStatements.push(db.delete(users).where(eq(users.id, userId)));

  // Garante execucao atomica de toda a remocao logica/estrutural.
  if (batchStatements.length > 0) {
    const [first, ...rest] = batchStatements;
    if (first) {
      await db.batch([first, ...rest]);
    }
  }

  // Limpeza best-effort de midia externa GIPHY (sem objeto no R2).
  for (const chunk of chunkArray(giphyAssetIds, D1_IN_CHUNK_SIZE)) {
    await db
      .delete(mediaAssets)
      .where(
        and(
          inArray(mediaAssets.id, chunk),
          eq(mediaAssets.status, "pending_delete"),
          eq(mediaAssets.source, "giphy")
        )
      );
  }

  // Limpeza best-effort de objetos R2; falhas ficam com status='pending_delete' para o Cron Trigger.
  let deletedR2ObjectsCount = 0;
  let pendingR2RetryCount = 0;

  for (const asset of r2Assets) {
    try {
      await mediaStorage.deleteObject(asset.storageKey);
      await db
        .delete(mediaAssets)
        .where(
          and(
            eq(mediaAssets.id, asset.id),
            eq(mediaAssets.status, "pending_delete")
          )
        );
      deletedR2ObjectsCount += 1;
    } catch {
      pendingR2RetryCount += 1;
    }
  }

  return {
    deleted: true,
    deletedPostsCount: userPostIds.length,
    deletedCommentsCount:
      leafDeleteIds.length +
      userCommentRows.filter((c) => userPostIdSet.has(c.postId)).length,
    tombstonedCommentsCount: tombstoneIds.length,
    markedMediaCount: allMediaIds.length,
    deletedR2ObjectsCount,
    pendingR2RetryCount,
  };
}

// Re-exportado utilitario de verificacao rapida de orfaos R2 pendentes para o Cron.
export async function listPendingDeleteR2Assets(
  db: Database,
  limit = 100
): Promise<Array<{ id: string; storageKey: string }>> {
  const rows = await db
    .select({
      id: mediaAssets.id,
      storageKey: mediaAssets.storageKey,
    })
    .from(mediaAssets)
    .where(
      and(
        eq(mediaAssets.status, "pending_delete"),
        eq(mediaAssets.source, "r2")
      )
    )
    .limit(limit);

  return rows.filter(
    (row): row is { id: string; storageKey: string } => row.storageKey !== null
  );
}
