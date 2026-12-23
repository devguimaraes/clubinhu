import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createDb, type Database } from "@/db";
import { mediaAssets, users } from "@/db/schema";
import { InMemoryMediaStorage } from "@/lib/seams/media-storage";
import { createTestD1, type TestD1Context } from "@/test/sqlite-d1";
import {
  cleanupPendingMedia,
  createInMemoryRateLimiter,
  createMediaUploadIntent,
  DEFAULT_ORPHAN_MEDIA_TTL_MS,
  detectImageMimeFromMagicBytes,
  getSignedMediaReadUrls,
  isAllowedGiphyUrl,
  MediaError,
  presignUploadInputSchema,
  registerGiphyAsset,
  searchGiphyGifs,
  verifyUploadedR2Asset,
} from "./index";

const MB = 1024 * 1024;
const PNG_HEADER = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
]);
const JPEG_HEADER = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
const GIF89_HEADER = new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61]);
const WEBP_HEADER = new Uint8Array([
  0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
]);
const SVG_HEADER = new TextEncoder().encode("<svg xmlns='http://www.w3.org/2000/svg'>");

async function seedUser(db: Database, id = "user-1"): Promise<void> {
  const now = new Date();
  await db.insert(users).values({
    id,
    name: "Membro",
    email: `${id}@clubinhu.test`,
    emailVerified: true,
    role: "member",
    createdAt: now,
    updatedAt: now,
  });
}

describe("media module", () => {
  let ctx: TestD1Context;
  let db: Database;
  let storage: InMemoryMediaStorage;

  beforeEach(async () => {
    ctx = createTestD1();
    db = createDb(ctx.d1);
    storage = new InMemoryMediaStorage();
    await seedUser(db, "user-1");
  });

  afterEach(() => {
    ctx.close();
  });

  describe("presign upload intent", () => {
    it("creates server-generated storageKey and pending media_assets row", async () => {
      const intent = await createMediaUploadIntent(db, storage, "user-1", {
        purpose: "post",
        mimeType: "image/png",
        sizeBytes: 256_000,
      });

      expect(intent.storageKey).toMatch(/^post\/user-1\/[0-9a-f-]{36}\.png$/);
      expect(intent.method).toBe("PUT");
      expect(intent.headers["Content-Type"]).toBe("image/png");

      const [row] = await db
        .select()
        .from(mediaAssets)
        .where(eq(mediaAssets.id, intent.mediaAssetId));
      expect(row?.ownerUserId).toBe("user-1");
      expect(row?.source).toBe("r2");
      expect(row?.status).toBe("pending");
      expect(row?.storageKey).toBe(intent.storageKey);
    });

    it("rejects image/svg+xml and enforces per-purpose size limits", async () => {
      const svgParsed = presignUploadInputSchema.safeParse({
        purpose: "post",
        mimeType: "image/svg+xml",
        sizeBytes: 1024,
      });
      expect(svgParsed.success).toBe(false);

      const svgPayload: unknown = {
        purpose: "post",
        mimeType: "image/svg+xml",
        sizeBytes: 1024,
      };
      await expect(
        createMediaUploadIntent(
          db,
          storage,
          "user-1",
          svgPayload as Parameters<typeof createMediaUploadIntent>[3]
        )
      ).rejects.toMatchObject({ code: "VALIDATION_ERROR", status: 400 });

      // Avatar: max 2 MB (imagem e GIF)
      await expect(
        createMediaUploadIntent(db, storage, "user-1", {
          purpose: "avatar",
          mimeType: "image/jpeg",
          sizeBytes: 2 * MB + 1,
        })
      ).rejects.toThrow(MediaError);

      // Post: imagem max 5 MB, GIF max 8 MB
      await expect(
        createMediaUploadIntent(db, storage, "user-1", {
          purpose: "post",
          mimeType: "image/webp",
          sizeBytes: 5 * MB + 1,
        })
      ).rejects.toThrow(MediaError);

      const okGif = await createMediaUploadIntent(db, storage, "user-1", {
        purpose: "post",
        mimeType: "image/gif",
        sizeBytes: 8 * MB,
      });
      expect(okGif.storageKey).toMatch(/\.gif$/);

      await expect(
        createMediaUploadIntent(db, storage, "user-1", {
          purpose: "comment",
          mimeType: "image/gif",
          sizeBytes: 8 * MB + 1,
        })
      ).rejects.toThrow(MediaError);
    });

    it("rejects unsafe userId containing path traversal characters", async () => {
      await expect(
        createMediaUploadIntent(db, storage, "../admin", {
          purpose: "avatar",
          mimeType: "image/png",
          sizeBytes: 1024,
        })
      ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    });
  });

  describe("magic bytes & uploaded R2 verification", () => {
    it("detects valid JPEG, PNG, GIF, and WebP magic bytes and rejects SVG", () => {
      expect(detectImageMimeFromMagicBytes(JPEG_HEADER)).toBe("image/jpeg");
      expect(detectImageMimeFromMagicBytes(PNG_HEADER)).toBe("image/png");
      expect(detectImageMimeFromMagicBytes(GIF89_HEADER)).toBe("image/gif");
      expect(detectImageMimeFromMagicBytes(WEBP_HEADER)).toBe("image/webp");
      expect(detectImageMimeFromMagicBytes(SVG_HEADER)).toBeNull();
    });

    it("verifies size, content-type, and magic bytes against R2 object metadata", async () => {
      storage.setObjectMetadata("post/user-1/valid.png", {
        size: 1000,
        contentType: "image/png",
        header: PNG_HEADER,
      });
      await expect(
        verifyUploadedR2Asset(storage, {
          id: "m-1",
          purpose: "post",
          storageKey: "post/user-1/valid.png",
          mimeType: "image/png",
          sizeBytes: 1000,
        })
      ).resolves.toBeUndefined();

      // SVG disfarçado de PNG
      storage.setObjectMetadata("post/user-1/spoof.png", {
        size: 1000,
        contentType: "image/png",
        header: SVG_HEADER,
      });
      await expect(
        verifyUploadedR2Asset(storage, {
          id: "m-2",
          purpose: "post",
          storageKey: "post/user-1/spoof.png",
          mimeType: "image/png",
          sizeBytes: 1000,
        })
      ).rejects.toMatchObject({ code: "MEDIA_MISMATCH" });

      // Tamanho divergente
      storage.setObjectMetadata("post/user-1/wrong-size.png", {
        size: 2048,
        contentType: "image/png",
        header: PNG_HEADER,
      });
      await expect(
        verifyUploadedR2Asset(storage, {
          id: "m-3",
          purpose: "post",
          storageKey: "post/user-1/wrong-size.png",
          mimeType: "image/png",
          sizeBytes: 1000,
        })
      ).rejects.toMatchObject({ code: "MEDIA_MISMATCH" });
    });
  });

  describe("signed read URLs", () => {
    it("signs only attached r2 assets and clamps TTL to max 600s", async () => {
      const urls = await getSignedMediaReadUrls(
        storage,
        [
          {
            id: "a1",
            source: "r2",
            status: "attached",
            storageKey: "post/u1/a1.png",
          },
          {
            id: "a2",
            source: "r2",
            status: "pending",
            storageKey: "post/u1/a2.png",
          },
          {
            id: "a3",
            source: "r2",
            status: "pending_delete",
            storageKey: "post/u1/a3.png",
          },
          {
            id: "a4",
            source: "giphy",
            status: "attached",
            storageKey: null,
          },
        ],
        { expiresInSeconds: 3600 }
      );

      expect(Object.keys(urls)).toEqual(["a1"]);
      expect(urls.a1?.url).toContain("X-Amz-Expires=600");
    });
  });

  describe("GIPHY allowlist, proxy & registration", () => {
    it("allows only official HTTPS GIPHY hosts without credentials", () => {
      expect(
        isAllowedGiphyUrl("https://media.giphy.com/media/abc123/giphy.gif")
      ).toBe(true);
      expect(
        isAllowedGiphyUrl("https://media0.giphy.com/media/abc123/200.gif")
      ).toBe(true);
      expect(
        isAllowedGiphyUrl("https://media4.giphy.com/media/abc123/giphy.gif")
      ).toBe(true);
      expect(isAllowedGiphyUrl("https://i.giphy.com/abc123.gif")).toBe(true);

      expect(
        isAllowedGiphyUrl("http://media.giphy.com/media/abc123/giphy.gif")
      ).toBe(false);
      expect(
        isAllowedGiphyUrl(
          "https://user:pass@media.giphy.com/media/abc123/giphy.gif"
        )
      ).toBe(false);
      expect(
        isAllowedGiphyUrl("https://media.giphy.com.evil.com/abc.gif")
      ).toBe(false);
      expect(isAllowedGiphyUrl("https://evil.example.com/abc.gif")).toBe(false);
      expect(
        isAllowedGiphyUrl("https://media.giphy.com:8443/media/abc/giphy.gif")
      ).toBe(false);
      expect(
        isAllowedGiphyUrl("https://media.giphy.com/media/abc/not-a-gif.html")
      ).toBe(false);
    });

    it("enforces sanitization, rate limit, timeout, and strict response filtering", async () => {
      const limiter = createInMemoryRateLimiter({
        maxRequests: 2,
        windowMs: 60_000,
      });
      const now = new Date("2026-12-23T00:00:00.000Z");

      const mockFetch: typeof fetch = async (input) => {
        const url = new URL(String(input));
        expect(url.searchParams.get("q")).toBe("bom dia");
        return new Response(
          JSON.stringify({
            data: [
              {
                id: "valid-1",
                title: "Bom dia",
                images: {
                  fixed_width: {
                    url: "https://media1.giphy.com/media/v1/200w.gif",
                    width: "200",
                    height: "150",
                  },
                  downsized_medium: {
                    url: "https://media1.giphy.com/media/v1/giphy.gif",
                    width: "480",
                    height: "360",
                  },
                },
              },
              {
                id: "malicious-host",
                title: "Evil",
                images: {
                  downsized_medium: {
                    url: "https://evil.example.com/steal.gif",
                  },
                },
              },
            ],
            pagination: { total_count: 2, offset: 0 },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      };

      const res = await searchGiphyGifs({
        apiKey: "secret-giphy-key",
        userId: "user-1",
        query: "  bom\n\t   dia  ",
        limit: 10,
        offset: 0,
        fetchImpl: mockFetch,
        rateLimiter: limiter,
        now,
      });
      expect(res.items).toHaveLength(1);
      expect(res.items[0]?.id).toBe("valid-1");

      // Segunda chamada passa no rate limit; terceira bloqueia com 429.
      await searchGiphyGifs({
        apiKey: "secret-giphy-key",
        userId: "user-1",
        query: "bom dia",
        fetchImpl: mockFetch,
        rateLimiter: limiter,
        now,
      });
      await expect(
        searchGiphyGifs({
          apiKey: "secret-giphy-key",
          userId: "user-1",
          query: "bom dia",
          fetchImpl: mockFetch,
          rateLimiter: limiter,
          now,
        })
      ).rejects.toMatchObject({ code: "RATE_LIMITED", status: 429 });

      // Timeout nao deve vazar apiKey na mensagem de erro.
      const timeoutFetch: typeof fetch = async () => {
        const err = new Error("aborted");
        err.name = "TimeoutError";
        throw err;
      };
      await expect(
        searchGiphyGifs({
          apiKey: "super-secret-api-key-123",
          userId: "user-2",
          query: "cafe",
          fetchImpl: timeoutFetch,
        })
      ).rejects.toSatisfy((error: unknown) => {
        return (
          error instanceof MediaError &&
          error.status === 504 &&
          !error.message.includes("super-secret-api-key-123")
        );
      });
    });

    it("registers valid GIPHY asset and rejects untrusted URLs", async () => {
      await expect(
        registerGiphyAsset(db, "user-1", {
          purpose: "post",
          externalUrl: "https://evil.example.com/x.gif",
        })
      ).rejects.toMatchObject({ code: "INVALID_URL" });

      const asset = await registerGiphyAsset(db, "user-1", {
        purpose: "post",
        externalUrl: "https://media2.giphy.com/media/abc/giphy.gif",
        width: 480,
        height: 270,
      });
      const [row] = await db
        .select()
        .from(mediaAssets)
        .where(eq(mediaAssets.id, asset.mediaAssetId));
      expect(row?.source).toBe("giphy");
      expect(row?.storageKey).toBeNull();
      expect(row?.mimeType).toBe("image/gif");
      expect(row?.status).toBe("pending");
    });
  });

  describe("cleanupPendingMedia outbox", () => {
    it("retries failed R2 deletes, removes >24h pending orphans, preserves recent pending & attached assets, and deletes giphy rows", async () => {
      const now = new Date("2026-12-23T12:00:00.000Z");
      const oldTime = new Date(now.getTime() - DEFAULT_ORPHAN_MEDIA_TTL_MS - 60_000);
      const recentTime = new Date(now.getTime() - 60_000);

      storage.objects.add("post/u1/fail.png");
      storage.objects.add("post/u1/ok.png");
      storage.objects.add("post/u1/orphan.jpg");
      storage.objects.add("post/u1/recent.jpg");
      storage.objects.add("post/u1/attached.png");
      storage.failDeleteKeys.add("post/u1/fail.png");

      await db.insert(mediaAssets).values([
        {
          id: "m-fail",
          ownerUserId: null,
          purpose: "post",
          source: "r2",
          storageKey: "post/u1/fail.png",
          mimeType: "image/png",
          sizeBytes: 100,
          status: "pending_delete",
          createdAt: oldTime,
        },
        {
          id: "m-ok",
          ownerUserId: null,
          purpose: "post",
          source: "r2",
          storageKey: "post/u1/ok.png",
          mimeType: "image/png",
          sizeBytes: 100,
          status: "pending_delete",
          createdAt: oldTime,
        },
        {
          id: "m-orphan",
          ownerUserId: "user-1",
          purpose: "post",
          source: "r2",
          storageKey: "post/u1/orphan.jpg",
          mimeType: "image/jpeg",
          sizeBytes: 100,
          status: "pending",
          createdAt: oldTime,
        },
        {
          id: "m-recent",
          ownerUserId: "user-1",
          purpose: "post",
          source: "r2",
          storageKey: "post/u1/recent.jpg",
          mimeType: "image/jpeg",
          sizeBytes: 100,
          status: "pending",
          createdAt: recentTime,
        },
        {
          id: "m-attached",
          ownerUserId: "user-1",
          purpose: "post",
          source: "r2",
          storageKey: "post/u1/attached.png",
          mimeType: "image/png",
          sizeBytes: 100,
          status: "attached",
          createdAt: oldTime,
        },
        {
          id: "m-giphy",
          ownerUserId: null,
          purpose: "comment",
          source: "giphy",
          externalUrl: "https://media.giphy.com/media/1/giphy.gif",
          mimeType: "image/gif",
          sizeBytes: 0,
          status: "pending_delete",
          createdAt: oldTime,
        },
      ]);

      const firstRun = await cleanupPendingMedia(db, storage, {
        now,
        batchSize: 50,
      });
      expect(firstRun.deletedR2Count).toBe(2);
      expect(firstRun.orphansMarkedCount).toBe(1);
      expect(firstRun.deletedGiphyCount).toBe(1);
      expect(firstRun.failedR2Count).toBe(1);

      const remainingAfterFirst = await db.select().from(mediaAssets);
      expect(remainingAfterFirst.map((r) => r.id).sort()).toEqual([
        "m-attached",
        "m-fail",
        "m-recent",
      ]);

      // Agora R2 se recupera: proxima execucao remove m-fail de forma idempotente.
      storage.failDeleteKeys.delete("post/u1/fail.png");
      const secondRun = await cleanupPendingMedia(db, storage, {
        now,
        batchSize: 50,
      });
      expect(secondRun.deletedR2Count).toBe(1);
      expect(secondRun.failedR2Count).toBe(0);

      const remainingAfterSecond = await db.select().from(mediaAssets);
      expect(remainingAfterSecond.map((r) => r.id).sort()).toEqual([
        "m-attached",
        "m-recent",
      ]);
    });
  });
});
