import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createDb, type Database } from "@/db";
import {
  checkD1RateLimit,
  createD1RateLimiter,
  enforceUsageLimit,
  RateLimitError,
  USAGE_LIMITS,
  purgeExpiredRateLimits,
} from "@/lib/rate-limit";
import { searchGiphyGifs } from "@/modules/media";
import { createTestD1, type TestD1Context } from "@/test/sqlite-d1";

describe("D1 distributed rate limiting", () => {
  let ctx: TestD1Context;
  let db: Database;

  beforeEach(() => {
    ctx = createTestD1();
    db = createDb(ctx.d1);
  });

  afterEach(() => {
    ctx.close();
  });

  it("enforces maxRequests within window, resets after expiry, and purges expired buckets", async () => {
    const t0 = new Date("2026-12-23T12:00:00.000Z");

    const r1 = await checkD1RateLimit(db, {
      key: "giphy_search:user-1",
      maxRequests: 2,
      windowMs: 60_000,
      now: t0,
    });
    const r2 = await checkD1RateLimit(db, {
      key: "giphy_search:user-1",
      maxRequests: 2,
      windowMs: 60_000,
      now: new Date(t0.getTime() + 1_000),
    });
    const r3 = await checkD1RateLimit(db, {
      key: "giphy_search:user-1",
      maxRequests: 2,
      windowMs: 60_000,
      now: new Date(t0.getTime() + 2_000),
    });

    expect(r1).toEqual({ allowed: true, retryAfterSeconds: 0 });
    expect(r2).toEqual({ allowed: true, retryAfterSeconds: 0 });
    expect(r3.allowed).toBe(false);
    expect(r3.retryAfterSeconds).toBeGreaterThanOrEqual(57);
    expect(r3.retryAfterSeconds).toBeLessThanOrEqual(59);

    // Apos expirar a janela, o contador reinicia atomicamente.
    const tAfter = new Date(t0.getTime() + 61_000);
    const r4 = await checkD1RateLimit(db, {
      key: "giphy_search:user-1",
      maxRequests: 2,
      windowMs: 60_000,
      now: tAfter,
    });
    expect(r4).toEqual({ allowed: true, retryAfterSeconds: 0 });

    // Expurgo remove apenas buckets vencidos.
    const purged = await purgeExpiredRateLimits(
      db,
      new Date(tAfter.getTime() + 65_000)
    );
    expect(purged.deletedCount).toBe(1);
  });

  it("limits each kind of action per subject", async () => {
    for (let i = 0; i < USAGE_LIMITS.report.maxRequests; i += 1) {
      await enforceUsageLimit(db, "report", "ana");
    }
    await expect(
      enforceUsageLimit(db, "report", "ana")
    ).rejects.toBeInstanceOf(RateLimitError);
    await expect(enforceUsageLimit(db, "report", "bia")).resolves.toBeUndefined();
    await expect(enforceUsageLimit(db, "post", "ana")).resolves.toBeUndefined();
  });

  it("integrates with searchGiphyGifs and rejects excess requests with RATE_LIMITED 429", async () => {
    const t0 = new Date("2026-12-23T12:00:00.000Z");
    const rateLimiter = createD1RateLimiter(db, {
      prefix: "giphy_search",
      maxRequests: 1,
      windowMs: 60_000,
    });

    const okFetch: typeof fetch = async () =>
      new Response(JSON.stringify({ data: [], pagination: { total_count: 0 } }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });

    const first = await searchGiphyGifs({
      apiKey: "test-key",
      userId: "member-1",
      query: "social media",
      rateLimiter,
      now: t0,
      fetchImpl: okFetch,
    });
    expect(first.items).toEqual([]);

    await expect(
      searchGiphyGifs({
        apiKey: "test-key",
        userId: "member-1",
        query: "social media",
        rateLimiter,
        now: new Date(t0.getTime() + 500),
        fetchImpl: okFetch,
      })
    ).rejects.toMatchObject({
      code: "RATE_LIMITED",
      status: 429,
    });
  });
});
