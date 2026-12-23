import { and, asc, eq, lt, or } from "drizzle-orm";
import type { Database } from "@/db";
import { mediaAssets } from "@/db/schema";
import type { MediaStorage } from "@/lib/seams/media-storage";

export const DEFAULT_ORPHAN_MEDIA_TTL_MS = 24 * 60 * 60 * 1000;
const DEFAULT_OUTBOX_BATCH_SIZE = 100;
const MAX_OUTBOX_BATCH_SIZE = 500;

export interface CleanupPendingMediaOptions {
  now?: Date;
  batchSize?: number;
  orphanAfterMs?: number;
}

export interface CleanupPendingMediaResult {
  scannedCount: number;
  orphansMarkedCount: number;
  deletedR2Count: number;
  deletedGiphyCount: number;
  failedR2Count: number;
}

export async function cleanupPendingMedia(
  db: Database,
  mediaStorage: MediaStorage,
  options: CleanupPendingMediaOptions = {}
): Promise<CleanupPendingMediaResult> {
  const now = options.now ?? new Date();
  const orphanAfterMs = options.orphanAfterMs ?? DEFAULT_ORPHAN_MEDIA_TTL_MS;
  const orphanCutoff = new Date(now.getTime() - orphanAfterMs);
  const batchSize = Math.max(
    1,
    Math.min(
      Math.floor(options.batchSize ?? DEFAULT_OUTBOX_BATCH_SIZE),
      MAX_OUTBOX_BATCH_SIZE
    )
  );

  const candidates = await db
    .select({
      id: mediaAssets.id,
      source: mediaAssets.source,
      status: mediaAssets.status,
      storageKey: mediaAssets.storageKey,
      createdAt: mediaAssets.createdAt,
    })
    .from(mediaAssets)
    .where(
      or(
        eq(mediaAssets.status, "pending_delete"),
        and(
          eq(mediaAssets.status, "pending"),
          lt(mediaAssets.createdAt, orphanCutoff)
        )
      )
    )
    .orderBy(asc(mediaAssets.createdAt))
    .limit(batchSize);

  let orphansMarkedCount = 0;
  let deletedR2Count = 0;
  let deletedGiphyCount = 0;
  let failedR2Count = 0;

  for (const asset of candidates) {
    // Promove orfaos 'pending' para 'pending_delete' de forma condicional antes de apagar no R2,
    // evitando corrida com um request concorrente que acabou de anexar a midia.
    if (asset.status === "pending") {
      const marked = await db
        .update(mediaAssets)
        .set({
          status: "pending_delete",
          ownerUserId: null,
          postId: null,
          commentId: null,
        })
        .where(
          and(
            eq(mediaAssets.id, asset.id),
            eq(mediaAssets.status, "pending"),
            lt(mediaAssets.createdAt, orphanCutoff)
          )
        )
        .returning({ id: mediaAssets.id });

      if (marked.length === 0) {
        continue;
      }
      orphansMarkedCount += 1;
    }

    if (asset.source === "giphy") {
      const removed = await db
        .delete(mediaAssets)
        .where(
          and(
            eq(mediaAssets.id, asset.id),
            eq(mediaAssets.status, "pending_delete")
          )
        )
        .returning({ id: mediaAssets.id });
      if (removed.length > 0) {
        deletedGiphyCount += 1;
      }
      continue;
    }

    if (!asset.storageKey) {
      continue;
    }

    try {
      await mediaStorage.deleteObject(asset.storageKey);
      const removed = await db
        .delete(mediaAssets)
        .where(
          and(
            eq(mediaAssets.id, asset.id),
            eq(mediaAssets.status, "pending_delete")
          )
        )
        .returning({ id: mediaAssets.id });
      if (removed.length > 0) {
        deletedR2Count += 1;
      }
    } catch {
      // Mantem status='pending_delete' para nova tentativa no proximo Cron (idempotente).
      failedR2Count += 1;
    }
  }

  return {
    scannedCount: candidates.length,
    orphansMarkedCount,
    deletedR2Count,
    deletedGiphyCount,
    failedR2Count,
  };
}
