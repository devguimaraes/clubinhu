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

export class RateLimitError extends Error {
  readonly status = 429;
  readonly retryAfterSeconds: number;

  constructor(retryAfterSeconds: number) {
    super("Muita coisa em pouco tempo. Espera um pouco e tenta de novo.");
    this.name = "RateLimitError";
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

const MINUTE_MS = 60_000;

/** Folgados para gente, apertados para robo. */
export const USAGE_LIMITS = {
  upload: { maxRequests: 100, windowMs: 24 * 60 * MINUTE_MS },
  post: { maxRequests: 20, windowMs: 60 * MINUTE_MS },
  // Trocar o link busca a previa de novo, entao editar tambem tem teto.
  edit: { maxRequests: 30, windowMs: 60 * MINUTE_MS },
  comment: { maxRequests: 30, windowMs: 5 * MINUTE_MS },
  report: { maxRequests: 10, windowMs: 60 * MINUTE_MS },
  invite: { maxRequests: 30, windowMs: 10 * MINUTE_MS },
  guess: { maxRequests: 60, windowMs: 10 * MINUTE_MS },
  message: { maxRequests: 60, windowMs: 5 * MINUTE_MS },
  // Escrever para muita gente que nunca respondeu e o jeito do spam.
  conversation: { maxRequests: 20, windowMs: 24 * 60 * MINUTE_MS },
  goal: { maxRequests: 30, windowMs: 60 * MINUTE_MS },
  pairInvite: { maxRequests: 10, windowMs: 24 * 60 * MINUTE_MS },
} as const;

/** `subject` e o id do Member ou o hash do IP. */
export async function enforceUsageLimit(
  db: Database,
  kind: keyof typeof USAGE_LIMITS,
  subject: string
): Promise<void> {
  const decision = await checkD1RateLimit(db, {
    key: `${kind}:${subject}`,
    ...USAGE_LIMITS[kind],
  });
  if (!decision.allowed) {
    throw new RateLimitError(decision.retryAfterSeconds);
  }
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
