import openNextWorker from "./.open-next/worker.js";
import { createDb } from "@/db";
import { purgeExpiredRateLimits } from "@/lib/rate-limit";
import type { MediaStorage } from "@/lib/seams/media-storage";
import {
  purgeExpiredAccess,
  purgeExpiredAccessLogs,
} from "@/modules/compliance";
import { cleanupPendingMedia } from "@/modules/media";

function createCronBucketDeleteAdapter(bucket: R2Bucket): MediaStorage {
  return {
    async createPresignedPut() {
      throw new Error("Presigned PUT is not supported inside scheduled job");
    },
    async createPresignedGet() {
      throw new Error("Presigned GET is not supported inside scheduled job");
    },
    async deleteObject(storageKey: string): Promise<void> {
      await bucket.delete(storageKey);
    },
  };
}

function summarizeError(reason: unknown): string {
  if (reason instanceof Error) {
    return `${reason.name}: ${reason.message}`.slice(0, 200);
  }
  return "Unknown error";
}

const worker: ExportedHandler<CloudflareEnv> = {
  async fetch(request, env, ctx) {
    if (!openNextWorker.fetch) {
      return new Response("Worker handler unavailable", { status: 500 });
    }
    return openNextWorker.fetch(request, env, ctx);
  },

  async scheduled(controller, env) {
    const now = new Date(controller.scheduledTime);
    const db = createDb(env.DB);
    const mediaStorage = createCronBucketDeleteAdapter(env.MEDIA_BUCKET);

    const [accessLogsResult, expiredAccessResult, mediaResult, rateLimitsResult] =
      await Promise.allSettled([
        purgeExpiredAccessLogs(db, now),
        purgeExpiredAccess(db, now),
        cleanupPendingMedia(db, mediaStorage, { now }),
        purgeExpiredRateLimits(db, now),
      ]);

    const logPayload: Record<string, unknown> = {
      event: "scheduled_job_completed",
      cron: controller.cron,
      scheduledTime: now.toISOString(),
    };

    if (accessLogsResult.status === "fulfilled") {
      logPayload.accessLogsDeletedCount = accessLogsResult.value.deletedCount;
    } else {
      logPayload.accessLogsError = summarizeError(accessLogsResult.reason);
    }

    if (expiredAccessResult.status === "fulfilled") {
      logPayload.sessionsDeletedCount = expiredAccessResult.value.sessionsCount;
      logPayload.linksDeletedCount = expiredAccessResult.value.linksCount;
    } else {
      logPayload.expiredAccessError = summarizeError(expiredAccessResult.reason);
    }

    if (mediaResult.status === "fulfilled") {
      logPayload.mediaScannedCount = mediaResult.value.scannedCount;
      logPayload.mediaOrphansMarkedCount = mediaResult.value.orphansMarkedCount;
      logPayload.mediaDeletedR2Count = mediaResult.value.deletedR2Count;
      logPayload.mediaDeletedGiphyCount = mediaResult.value.deletedGiphyCount;
      logPayload.mediaFailedR2Count = mediaResult.value.failedR2Count;
    } else {
      logPayload.mediaError = summarizeError(mediaResult.reason);
    }

    if (rateLimitsResult.status === "fulfilled") {
      logPayload.rateLimitsDeletedCount = rateLimitsResult.value.deletedCount;
    } else {
      logPayload.rateLimitsError = summarizeError(rateLimitsResult.reason);
    }

    const hasError =
      accessLogsResult.status === "rejected" ||
      expiredAccessResult.status === "rejected" ||
      mediaResult.status === "rejected" ||
      rateLimitsResult.status === "rejected";

    if (hasError) {
      console.error(JSON.stringify(logPayload));
      throw new Error("One or more scheduled maintenance jobs failed");
    }

    console.info(JSON.stringify(logPayload));
  },
};

export default worker;
