import { lt, sql } from "drizzle-orm";
import type { Database } from "@/db";
import { rateLimits } from "@/db/schema";
import type { GiphyRateLimiter, RateLimitDecision } from "@/modules/media/giphy";

export interface CheckD1RateLimitParams {
  key: string;
  maxRequests: number;
  windowMs: number;
  now?: Date;
}

// Upsert atomico em D1/SQLite para rate limiting distribuido entre isolates do Worker.
export async function checkD1RateLimit(
  db: Database,
  params: CheckD1RateLimitParams
): Promise<RateLimitDecision> {
  const nowMs = (params.now ?? new Date()).getTime();
  const nextResetMs = nowMs + params.windowMs;

  const rows = await db.all<{ count: number; reset_at: number }>(sql`
    INSERT INTO rate_limits (key, count, reset_at)
    VALUES (${params.key}, 1, ${nextResetMs})
    ON CONFLICT(key) DO UPDATE SET
      count = CASE WHEN rate_limits.reset_at <= ${nowMs} THEN 1 ELSE rate_limits.count + 1 END,
      reset_at = CASE WHEN rate_limits.reset_at <= ${nowMs} THEN ${nextResetMs} ELSE rate_limits.reset_at END
    RETURNING count, reset_at
  `);

  const row = rows[0];
  if (!row) {
    throw new Error("Failed to evaluate rate limit bucket");
  }

  const count = Number(row.count);
  const resetAtMs = Number(row.reset_at);

  if (count > params.maxRequests) {
    const retryAfterMs = Math.max(1000, resetAtMs - nowMs);
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil(retryAfterMs / 1000),
    };
  }

  return {
    allowed: true,
    retryAfterSeconds: 0,
  };
}

export function createD1RateLimiter(
  db: Database,
  options: {
    prefix: string;
    maxRequests: number;
    windowMs: number;
  }
): GiphyRateLimiter {
  return {
    check(userId: string, now?: Date): Promise<RateLimitDecision> {
      return checkD1RateLimit(db, {
        key: `${options.prefix}:${userId}`,
        maxRequests: options.maxRequests,
        windowMs: options.windowMs,
        now,
      });
    },
  };
}

export async function purgeExpiredRateLimits(
  db: Database,
  now: Date = new Date()
): Promise<{ deletedCount: number }> {
  const deleted = await db
    .delete(rateLimits)
    .where(lt(rateLimits.resetAt, now))
    .returning({ key: rateLimits.key });

  return { deletedCount: deleted.length };
}
