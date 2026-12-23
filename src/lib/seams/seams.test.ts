import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { proxy } from "@/proxy";
import { InMemoryEmailSender } from "./email-sender";
import {
  InMemoryMediaStorage,
  MAX_PRESIGNED_GET_TTL_SECONDS,
  R2StorageAdapter,
} from "./media-storage";

describe("seams & proxy", () => {
  describe("R2StorageAdapter", () => {
    const adapter = new R2StorageAdapter({
      accountId: "test-account-id",
      accessKeyId: "test-access-key",
      secretAccessKey: "test-secret-key",
      bucketName: "clubinhu-private-test",
    });

    it("signs presigned PUT URLs with content-type and rejects invalid storage keys", async () => {
      const put = await adapter.createPresignedPut({
        storageKey: "posts/123e4567-e89b-12d3-a456-426614174000.png",
        contentType: "image/png",
        contentLength: 1024,
        expiresInSeconds: 120,
      });

      const parsed = new URL(put.url);
      expect(parsed.hostname).toBe("test-account-id.r2.cloudflarestorage.com");
      expect(parsed.pathname).toBe(
        "/clubinhu-private-test/posts/123e4567-e89b-12d3-a456-426614174000.png"
      );
      expect(parsed.searchParams.get("X-Amz-Algorithm")).toBe("AWS4-HMAC-SHA256");
      expect(parsed.searchParams.get("X-Amz-Signature")).toMatch(/^[a-f0-9]+$/);
      expect(parsed.searchParams.get("X-Amz-Expires")).toBe("120");
      const signedHeaders = parsed.searchParams.get("X-Amz-SignedHeaders");
      expect(signedHeaders).toBe("content-length;content-type;host");
      expect(put.method).toBe("PUT");
      expect(put.headers["Content-Type"]).toBe("image/png");

      await expect(
        adapter.createPresignedPut({
          storageKey: "../secrets.txt",
          contentType: "image/png",
          contentLength: 100,
        })
      ).rejects.toThrow("Invalid storage key");
    });

    it("caps presigned GET URL TTL to 600 seconds (10 minutes)", async () => {
      const get = await adapter.createPresignedGet({
        storageKey: "avatars/u1.webp",
        expiresInSeconds: 99_999,
      });
      const parsed = new URL(get.url);
      expect(parsed.searchParams.get("X-Amz-Expires")).toBe(
        String(MAX_PRESIGNED_GET_TTL_SECONDS)
      );
    });

    it("supports native R2Bucket binding for object deletion", async () => {
      const deleted: string[] = [];
      const bucketAdapter = new R2StorageAdapter({
        accountId: "test-account-id",
        accessKeyId: "test-access-key",
        secretAccessKey: "test-secret-key",
        bucketName: "clubinhu-private-test",
        bucket: {
          delete: async (keys: string | string[]) => {
            if (Array.isArray(keys)) {
              deleted.push(...keys);
            } else {
              deleted.push(keys);
            }
          },
        } as R2Bucket,
      });

      await bucketAdapter.deleteObject("posts/demo.jpg");
      expect(deleted).toEqual(["posts/demo.jpg"]);
    });
  });

  describe("InMemory seams", () => {
    it("records and deletes objects in InMemoryMediaStorage", async () => {
      const storage = new InMemoryMediaStorage();
      await storage.createPresignedPut({
        storageKey: "posts/a.png",
        contentType: "image/png",
        contentLength: 500,
      });
      expect(storage.objects.has("posts/a.png")).toBe(true);
      await storage.deleteObject("posts/a.png");
      expect(storage.objects.has("posts/a.png")).toBe(false);
    });

    it("records messages in InMemoryEmailSender", async () => {
      const sender = new InMemoryEmailSender();
      const res = await sender.send({
        to: "user@clubinhu.test",
        subject: "Bem-vindo",
        html: "<p>Olá</p>",
        text: "Olá",
      });
      expect(res.id).toBe("mem_1");
      expect(sender.sent).toHaveLength(1);
    });
  });

  describe("src/proxy.ts", () => {
    it("redirects unauthenticated requests on protected routes to /entrar with next param", () => {
      const res = proxy(
        new NextRequest("https://clubinhu.test/feed?topic=geral")
      );
      expect(res.status).toBe(307);
      const location = res.headers.get("location");
      expect(location).toBe(
        "https://clubinhu.test/entrar?next=%2Ffeed%3Ftopic%3Dgeral"
      );
    });

    it("allows requests with session cookie present and skips public routes", () => {
      const authed = proxy(
        new NextRequest("https://clubinhu.test/admin/convites", {
          headers: {
            cookie: "__Secure-better-auth.session_token=opaque-cookie-value",
          },
        })
      );
      expect(authed.status).toBe(200);
      expect(authed.headers.get("location")).toBeNull();

      const pub = proxy(new NextRequest("https://clubinhu.test/"));
      expect(pub.status).toBe(200);
      expect(pub.headers.get("location")).toBeNull();
    });
  });
});
