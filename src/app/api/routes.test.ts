import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createDb, type Database } from "@/db";
import {
  invitations,
  postLinkPreviews,
  posts,
  sessions,
  suspensions,
  topics,
  users,
} from "@/db/schema";
import {
  handleAccountExportGet,
  handleConversationGet,
  handleConversationSeenPost,
  handleFeedUpdatesGet,
  handleGifsSearchGet,
  handleInvitationClaimPost,
  handleLinkPreviewImageGet,
  handleMediaPresignPost,
  handleNoticeCountGet,
} from "@/lib/api-handlers";
import { withPrivateNoStore } from "@/lib/api-response";
import { INVITE_COOKIE_NAME } from "@/lib/auth";
import { InMemoryMediaStorage } from "@/lib/seams/media-storage";
import { LINK_PREVIEW_IMAGE_MAX_BYTES } from "@/modules/community";
import type { SessionResolver } from "@/modules/identity";
import { sendMessage } from "@/modules/messages";
import { seedMember } from "@/test/seed";
import { createTestD1, type TestD1Context } from "@/test/sqlite-d1";

interface SeededSession {
  userId: string;
  sessionId: string;
  token: string;
}

function createStubAuth(
  sessionByHeader: Map<string, SeededSession>
): SessionResolver {
  return {
    api: {
      async getSession({ headers }) {
        const key = headers.get("x-test-session");
        if (!key) {
          return null;
        }
        const found = sessionByHeader.get(key);
        if (!found) {
          return null;
        }
        return {
          session: {
            id: found.sessionId,
            userId: found.userId,
            token: found.token,
            expiresAt: new Date(Date.now() + 60 * 60 * 1000),
          },
          user: { id: found.userId },
        };
      },
    },
  };
}

describe("API Route Handlers", () => {
  let ctx: TestD1Context;
  let db: Database;
  let mediaStorage: InMemoryMediaStorage;
  let sessionMap: Map<string, SeededSession>;
  let auth: SessionResolver;

  const memberUser: SeededSession = {
    userId: "user-member-1",
    sessionId: "sess-member-1",
    token: "tok-member-1",
  };
  const suspendedUser: SeededSession = {
    userId: "user-suspended-1",
    sessionId: "sess-suspended-1",
    token: "tok-suspended-1",
  };

  beforeEach(async () => {
    ctx = createTestD1();
    db = createDb(ctx.d1);
    mediaStorage = new InMemoryMediaStorage();
    sessionMap = new Map([
      ["member", memberUser],
      ["suspended", suspendedUser],
    ]);
    auth = createStubAuth(sessionMap);

    const now = new Date();
    const future = new Date(now.getTime() + 60 * 60 * 1000);

    await db.insert(users).values([
      {
        id: memberUser.userId,
        name: "Ana Social",
        email: "ana@example.com",
        emailVerified: true,
        role: "member",
        createdAt: now,
        updatedAt: now,
      },
      {
        id: suspendedUser.userId,
        name: "Beto Suspenso",
        email: "beto@example.com",
        emailVerified: true,
        role: "member",
        createdAt: now,
        updatedAt: now,
      },
    ]);

    await db.insert(sessions).values([
      {
        id: memberUser.sessionId,
        userId: memberUser.userId,
        token: memberUser.token,
        expiresAt: future,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: suspendedUser.sessionId,
        userId: suspendedUser.userId,
        token: suspendedUser.token,
        expiresAt: future,
        createdAt: now,
        updatedAt: now,
      },
    ]);

    await db.insert(suspensions).values({
      id: "susp-1",
      userId: suspendedUser.userId,
      reason: "Violação de teste",
      active: true,
      createdAt: now,
    });

    await db.insert(topics).values({
      id: "topic-geral",
      slug: "geral",
      name: "Geral",
      sortOrder: 0,
      createdAt: now,
      updatedAt: now,
    });
  });

  afterEach(() => {
    ctx.close();
  });

  describe("withPrivateNoStore", () => {
    it("sets private no-store while preserving multiple Set-Cookie headers", () => {
      const headers = new Headers();
      headers.append("set-cookie", "a=1; Path=/; HttpOnly");
      headers.append("set-cookie", "b=2; Path=/; HttpOnly");
      const wrapped = withPrivateNoStore(
        new Response("ok", { status: 200, headers })
      );

      expect(wrapped.headers.get("cache-control")).toBe("private, no-store");
      expect(wrapped.headers.getSetCookie()).toEqual([
        "a=1; Path=/; HttpOnly",
        "b=2; Path=/; HttpOnly",
      ]);
    });
  });

  describe("POST /api/media/presign", () => {
    it("returns 401 without session and sets private no-store", async () => {
      const req = new Request("https://clubinhu.test/api/media/presign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          purpose: "post",
          mimeType: "image/png",
          sizeBytes: 1024,
        }),
      });
      const res = await handleMediaPresignPost(req, { auth, db, mediaStorage });
      expect(res.status).toBe(401);
      expect(res.headers.get("cache-control")).toBe("private, no-store");
    });

    it("returns 403 for suspended user", async () => {
      const req = new Request("https://clubinhu.test/api/media/presign", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-test-session": "suspended",
        },
        body: JSON.stringify({
          purpose: "post",
          mimeType: "image/png",
          sizeBytes: 1024,
        }),
      });
      const res = await handleMediaPresignPost(req, { auth, db, mediaStorage });
      expect(res.status).toBe(403);
      expect(res.headers.get("cache-control")).toBe("private, no-store");
    });

    it("rejects image/svg+xml via Zod", async () => {
      const req = new Request("https://clubinhu.test/api/media/presign", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-test-session": "member",
        },
        body: JSON.stringify({
          purpose: "post",
          mimeType: "image/svg+xml",
          sizeBytes: 512,
        }),
      });
      const res = await handleMediaPresignPost(req, { auth, db, mediaStorage });
      expect(res.status).toBe(400);
      expect(res.headers.get("cache-control")).toBe("private, no-store");
    });

    it("returns upload intent without leaking storageKey", async () => {
      const req = new Request("https://clubinhu.test/api/media/presign", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-test-session": "member",
        },
        body: JSON.stringify({
          purpose: "post",
          mimeType: "image/webp",
          sizeBytes: 2048,
        }),
      });
      const res = await handleMediaPresignPost(req, { auth, db, mediaStorage });
      expect(res.status).toBe(200);
      expect(res.headers.get("cache-control")).toBe("private, no-store");
      const data = (await res.json()) as Record<string, unknown>;
      expect(typeof data.mediaAssetId).toBe("string");
      expect(typeof data.uploadUrl).toBe("string");
      expect(typeof data.expiresAt).toBe("string");
      expect(data.headers).toEqual({ "Content-Type": "image/webp" });
      expect("storageKey" in data).toBe(false);
    });
  });

  describe("GET /api/gifs/search", () => {
    it("returns 401 without session", async () => {
      const req = new Request(
        "https://clubinhu.test/api/gifs/search?q=social"
      );
      const res = await handleGifsSearchGet(req, {
        auth,
        db,
        giphyApiKey: "secret-giphy-key-123",
      });
      expect(res.status).toBe(401);
      expect(res.headers.get("cache-control")).toBe("private, no-store");
    });

    it("validates query params via Zod", async () => {
      const req = new Request(
        "https://clubinhu.test/api/gifs/search?q=&limit=99",
        {
          headers: { "x-test-session": "member" },
        }
      );
      const res = await handleGifsSearchGet(req, {
        auth,
        db,
        giphyApiKey: "secret-giphy-key-123",
      });
      expect(res.status).toBe(400);
      expect(res.headers.get("cache-control")).toBe("private, no-store");
    });

    it("does not leak GIPHY API key when upstream fails", async () => {
      const secretKey = "SUPER_SECRET_GIPHY_KEY_DO_NOT_LEAK";
      const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(
        new Response("upstream boom", { status: 500 })
      );
      const req = new Request(
        "https://clubinhu.test/api/gifs/search?q=meme",
        {
          headers: { "x-test-session": "member" },
        }
      );
      const res = await handleGifsSearchGet(
        req,
        { auth, db, giphyApiKey: secretKey },
        { fetchImpl }
      );
      expect(res.status).toBe(502);
      expect(res.headers.get("cache-control")).toBe("private, no-store");
      const text = await res.text();
      expect(text).not.toContain(secretKey);
    });
  });

  describe("GET /api/feed/updates", () => {
    it("returns 401 without session", async () => {
      const req = new Request(
        `https://clubinhu.test/api/feed/updates?since=${Date.now()}`
      );
      const res = await handleFeedUpdatesGet(req, { auth, db });
      expect(res.status).toBe(401);
      expect(res.headers.get("cache-control")).toBe("private, no-store");
    });

    it("counts new posts created after since timestamp", async () => {
      const baseMs = Date.now() - 10_000;
      await db.insert(posts).values({
        id: "post-1",
        authorId: memberUser.userId,
        topicId: "topic-geral",
        body: "Novo post na timeline",
        createdAt: new Date(baseMs + 5_000),
        updatedAt: new Date(baseMs + 5_000),
      });

      const req = new Request(
        `https://clubinhu.test/api/feed/updates?since=${baseMs}&topicSlug=geral`,
        {
          headers: { "x-test-session": "member" },
        }
      );
      const res = await handleFeedUpdatesGet(req, { auth, db });
      expect(res.status).toBe(200);
      expect(res.headers.get("cache-control")).toBe("private, no-store");
      const data = (await res.json()) as { count: number; checkedAt: number };
      expect(data.count).toBe(1);
      expect(typeof data.checkedAt).toBe("number");
    });
  });

  describe("GET /api/previa/[id]", () => {
    const PNG = new Uint8Array([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3,
    ]);
    const IMAGE_URL = "https://cdn.example.com/capa.png";

    async function get(
      fetchImpl: typeof fetch,
      { session = "member", imageUrl = IMAGE_URL as string | null } = {}
    ) {
      const now = new Date();
      await db.insert(posts).values({
        id: "p",
        authorId: memberUser.userId,
        topicId: "topic-geral",
        body: "https://example.com",
        createdAt: now,
        updatedAt: now,
      });
      await db.insert(postLinkPreviews).values({
        id: "lp",
        postId: "p",
        url: "https://example.com",
        imageUrl,
        fetchedAt: now,
      });
      return handleLinkPreviewImageGet(
        new Request("https://clubinhu.test/api/previa/p", {
          headers: { "x-test-session": session },
        }),
        { db, auth, fetchImpl },
        "p"
      );
    }

    it("serves the stored image to members, with the type read from its bytes", async () => {
      const fetchImpl = vi.fn<typeof fetch>(
        async () =>
          new Response(PNG, { headers: { "Content-Type": "text/html" } })
      );
      const response = await get(fetchImpl);
      expect(response.status).toBe(200);
      expect(response.headers.get("Content-Type")).toBe("image/png");
      expect(response.headers.get("Cache-Control")).toMatch(/^private,/);
      expect(new Uint8Array(await response.arrayBuffer())).toEqual(PNG);
      expect(fetchImpl).toHaveBeenCalledOnce();
      expect(fetchImpl.mock.calls[0]?.[0]).toBe(IMAGE_URL);
    });

    it.each(["none", "suspended"])(
      "does not fetch anything for a visitor without access (%s)",
      async (session) => {
        const fetchImpl = vi.fn<typeof fetch>();
        const response = await get(fetchImpl, { session });
        expect([401, 403]).toContain(response.status);
        expect(fetchImpl).not.toHaveBeenCalled();
      }
    );

    it.each([
      ["SVG", new Response("<svg onload='alert(1)'/>")],
      ["HTML", new Response("<html></html>")],
      ["error page", new Response(PNG, { status: 500 })],
      [
        "image over the cap",
        new Response(
          new Blob([PNG, new Uint8Array(LINK_PREVIEW_IMAGE_MAX_BYTES)])
        ),
      ],
      [
        "redirect to a private address",
        new Response(null, {
          status: 302,
          headers: { Location: "http://169.254.169.254/latest" },
        }),
      ],
    ])("answers 404 for %s", async (_name, upstream) => {
      const fetchImpl = vi.fn<typeof fetch>(async () => upstream);
      const response = await get(fetchImpl);
      expect(response.status).toBe(404);
      expect(response.headers.get("Cache-Control")).toBe("private, no-store");
      expect(fetchImpl).toHaveBeenCalledOnce();
    });

    it("answers 404 without fetching when the preview has no safe image", async () => {
      const fetchImpl = vi.fn<typeof fetch>();
      const response = await get(fetchImpl, {
        imageUrl: "http://127.0.0.1/capa.png",
      });
      expect(response.status).toBe(404);
      expect(fetchImpl).not.toHaveBeenCalled();
    });
  });

  describe("/api/mensagens/[id]", () => {
    const URL_BASE = "https://clubinhu.dev/api/mensagens/lia";
    const request = (query = "", who: string | null = "leitor") =>
      new Request(`${URL_BASE}${query}`, {
        headers: who ? { "x-test-session": who } : {},
      });

    beforeEach(async () => {
      for (const id of ["leitor", "lia", "outra"]) {
        await seedMember(db, id);
        sessionMap.set(id, { userId: id, sessionId: id, token: id });
        await db.insert(sessions).values({
          id,
          userId: id,
          token: id,
          expiresAt: new Date(Date.now() + 60_000),
          createdAt: new Date(),
          updatedAt: new Date(),
        });
      }
      await sendMessage(db, "lia", "leitor", "Só para você");
    });

    it("refuses visitors and suspended users", async () => {
      for (const [who, status] of [
        [null, 401],
        ["suspended", 403],
      ] as const) {
        const response = await handleConversationGet(
          request("", who),
          { auth, db },
          "lia"
        );
        expect(response.status).toBe(status);
        expect(response.headers.get("Cache-Control")).toBe("private, no-store");
      }
    });

    it("sends the conversation once and 204 while it does not change", async () => {
      const response = await handleConversationGet(request(), { auth, db }, "lia");
      const room = (await response.json()) as {
        revision: number;
        messages: { body: string; isOwn: boolean }[];
      };
      expect(room.messages).toMatchObject([
        { body: "Só para você", isOwn: false },
      ]);
      expect(JSON.stringify(room)).not.toContain("authorId");

      const again = await handleConversationGet(
        request(`?desde=${room.revision}`),
        { auth, db },
        "lia"
      );
      expect(again.status).toBe(204);
    });

    it("shows an outsider an empty conversation, never the one of the pair", async () => {
      const response = await handleConversationGet(
        request("", "outra"),
        { auth, db },
        "lia"
      );
      expect(await response.json()).toMatchObject({ messages: [], revision: 0 });
    });

    it("rejects bad parameters", async () => {
      for (const query of ["?desde=-1", "?desde=abc", "?antes=abc&id=x"]) {
        const response = await handleConversationGet(
          request(query),
          { auth, db },
          "lia"
        );
        expect(response.status).toBe(400);
      }
    });

    it("counts the message with the notices until it is read", async () => {
      const unread = async () => {
        const response = await handleNoticeCountGet(request(), { auth, db });
        const payload = (await response.json()) as {
          messages: { count: number; from: string | null };
        };
        return payload.messages;
      };
      expect(await unread()).toMatchObject({ count: 1, from: "lia" });

      const seen = await handleConversationSeenPost(
        new Request(URL_BASE, {
          method: "POST",
          headers: { "x-test-session": "leitor" },
          body: JSON.stringify({ until: Date.now() }),
        }),
        { auth, db },
        "lia"
      );
      expect(await seen.json()).toMatchObject({ count: 0 });
      expect(await unread()).toMatchObject({ count: 0 });
    });
  });

  describe("GET /api/account/export", () => {
    it("returns 401 without session", async () => {
      const req = new Request("https://clubinhu.test/api/account/export");
      const res = await handleAccountExportGet(req, { auth, db });
      expect(res.status).toBe(401);
      expect(res.headers.get("cache-control")).toBe("private, no-store");
    });

    it("allows suspended user to export only their own data as attachment", async () => {
      const req = new Request("https://clubinhu.test/api/account/export", {
        headers: { "x-test-session": "suspended" },
      });
      const res = await handleAccountExportGet(req, { auth, db });
      expect(res.status).toBe(200);
      expect(res.headers.get("cache-control")).toBe("private, no-store");
      expect(res.headers.get("content-disposition")).toBe(
        'attachment; filename="grupinho-dados.json"'
      );
      const payload = (await res.json()) as {
        user: { id: string; email: string };
      };
      expect(payload.user.id).toBe(suspendedUser.userId);
      expect(payload.user.email).toBe("beto@example.com");
      expect(JSON.stringify(payload)).not.toContain("ana@example.com");
    });
  });

  describe("POST /api/invitations/claim", () => {
    it("sets HttpOnly SameSite=Lax Secure cookie on HTTPS without leaking note", async () => {
      const now = new Date();
      await db.insert(invitations).values({
        id: "inv-1",
        code: "CLUBINHU1234",
        note: "NOTA INTERNA CONFIDENCIAL DO ADMIN",
        maxUses: 1,
        usesCount: 0,
        expiresAt: new Date(now.getTime() + 24 * 60 * 60 * 1000),
        createdAt: now,
      });

      const req = new Request("https://clubinhu.test/api/invitations/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: "clubinhu1234" }),
      });

      const res = await handleInvitationClaimPost(req, {
        db,
        env: { BETTER_AUTH_URL: "https://clubinhu.test" },
      });
      expect(res.status).toBe(200);
      expect(res.headers.get("cache-control")).toBe("private, no-store");

      const setCookie = res.headers.get("set-cookie") ?? "";
      expect(setCookie).toContain(`${INVITE_COOKIE_NAME}=CLUBINHU1234`);
      expect(setCookie).toContain("HttpOnly");
      expect(setCookie).toContain("SameSite=Lax");
      expect(setCookie).toContain("Path=/");
      expect(setCookie).toContain("Secure");

      const text = await res.text();
      expect(text).not.toContain("CONFIDENCIAL");
      expect(text).not.toContain("inv-1");
      expect(text).not.toContain("maxUses");
      expect(text).not.toContain("usesCount");
    });

    it("does not set cookie when invitation is revoked", async () => {
      const now = new Date();
      await db.insert(invitations).values({
        id: "inv-revoked",
        code: "REVOKED12345",
        note: "Segredo interno",
        maxUses: 1,
        usesCount: 0,
        expiresAt: new Date(now.getTime() + 24 * 60 * 60 * 1000),
        revokedAt: now,
        createdAt: now,
      });

      const req = new Request("https://clubinhu.test/api/invitations/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: "REVOKED12345" }),
      });

      const res = await handleInvitationClaimPost(req, {
        db,
        env: { BETTER_AUTH_URL: "https://clubinhu.test" },
      });
      expect(res.status).toBe(409);
      expect(res.headers.get("cache-control")).toBe("private, no-store");
      expect(res.headers.get("set-cookie")).toBeNull();
      const body = (await res.json()) as { valid: boolean; status: string };
      expect(body).toEqual({ valid: false, status: "revoked" });
    });
  });
});
