import { and, asc, eq, inArray, lt, or } from "drizzle-orm";
import type { Database } from "@/db";
import { mediaAssets } from "@/db/schema";
import type { MediaStorage } from "@/lib/seams/media-storage";

export const DEFAULT_ORPHAN_MEDIA_TTL_MS = 24 * 60 * 60 * 1000;
/** O D1 aceita ate 100 parametros por consulta, e a lista de ids usa quase todos. */
const MAX_OUTBOX_BATCH_SIZE = 90;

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
      Math.floor(options.batchSize ?? MAX_OUTBOX_BATCH_SIZE),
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

  // Promove orfaos 'pending' para 'pending_delete' de forma condicional antes de apagar no R2,
  // evitando corrida com um request concorrente que acabou de anexar a midia.
  const orphanIds = candidates
    .filter((asset) => asset.status === "pending")
    .map((asset) => asset.id);
  const marked =
    orphanIds.length === 0
      ? []
      : await db
          .update(mediaAssets)
          .set({
            status: "pending_delete",
            ownerUserId: null,
            postId: null,
            commentId: null,
          })
          .where(
            and(
              inArray(mediaAssets.id, orphanIds),
              eq(mediaAssets.status, "pending"),
              lt(mediaAssets.createdAt, orphanCutoff)
            )
          )
          .returning({ id: mediaAssets.id });
  const markedIds = new Set(marked.map((row) => row.id));

  let failedR2Count = 0;
  const removableIds: string[] = [];
  for (const asset of candidates) {
    if (asset.status === "pending" && !markedIds.has(asset.id)) {
      continue;
    }
    if (asset.source === "r2") {
      if (!asset.storageKey) {
        continue;
      }
      try {
        await mediaStorage.deleteObject(asset.storageKey);
      } catch {
        // Mantem status='pending_delete' para nova tentativa no proximo Cron (idempotente).
        failedR2Count += 1;
        continue;
      }
    }
    removableIds.push(asset.id);
  }

  const removed =
    removableIds.length === 0
      ? []
      : await db
          .delete(mediaAssets)
          .where(
            and(
              inArray(mediaAssets.id, removableIds),
              eq(mediaAssets.status, "pending_delete")
            )
          )
          .returning({ source: mediaAssets.source });
  const deletedR2Count = removed.filter((row) => row.source === "r2").length;

  return {
    scannedCount: candidates.length,
    orphansMarkedCount: marked.length,
    deletedR2Count,
    deletedGiphyCount: removed.length - deletedR2Count,
    failedR2Count,
  };
}
