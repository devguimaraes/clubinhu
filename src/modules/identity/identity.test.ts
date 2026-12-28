import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createDb, type Database } from "@/db";
import { mediaAssets, sessions, suspensions, users } from "@/db/schema";
import { createAuth, INVITE_COOKIE_NAME, INVITE_HEADER_NAME } from "@/lib/auth";
import { InMemoryEmailSender } from "@/lib/seams/email-sender";
import { createTestD1, type TestD1Context } from "@/test/sqlite-d1";
import {
  consumeInvitationAtomic,
  createInvitation,
  getProfileByHandle,
  hasActiveMembership,
  IdentityError,
  listInvitations,
  requireAdmin,
  requireMember,
  requireUser,
  revokeInvitation,
  searchDirectory,
  upsertProfile,
  validatePublicInvitation,
  type AuthenticatedUser,
  type SessionResolver,
} from "./index";

const TEST_ENV = {
  ACCESS_MODE: "invite_only",
  BETTER_AUTH_SECRET: "test-secret-with-at-least-32-characters-123456",
  BETTER_AUTH_URL: "https://clubinhu.test",
};

function makeAdminActor(id = "admin-1"): AuthenticatedUser {
  return {
    id,
    name: "Admin Teste",
    email: "admin@clubinhu.test",
    emailVerified: true,
    image: null,
    role: "admin",
    invitedByInvitationId: null,
  };
}

function makeMemberActor(id = "member-1"): AuthenticatedUser {
  return {
    id,
    name: "Membro Teste",
    email: "member@clubinhu.test",
    emailVerified: true,
    image: null,
    role: "member",
    invitedByInvitationId: null,
  };
}

async function seedUser(
  db: Database,
  overrides: {
    id: string;
    email: string;
    name?: string;
    role?: "member" | "admin";
  }
): Promise<void> {
  const now = new Date();
  await db.insert(users).values({
    id: overrides.id,
    name: overrides.name ?? "Usuário Teste",
    email: overrides.email,
    emailVerified: true,
    role: overrides.role ?? "member",
    invitedByInvitationId: null,
    createdAt: now,
    updatedAt: now,
  });
}

async function seedSession(
  db: Database,
  overrides: {
    id: string;
    userId: string;
    token: string;
    expiresAt?: Date;
  }
): Promise<Date> {
  const now = new Date();
  const expiresAt =
    overrides.expiresAt ?? new Date(now.getTime() + 24 * 60 * 60 * 1000);
  await db.insert(sessions).values({
    id: overrides.id,
    userId: overrides.userId,
    token: overrides.token,
    expiresAt,
    createdAt: now,
    updatedAt: now,
  });
  return expiresAt;
}

function makeStubAuth(
  session: {
    id: string;
    userId: string;
    token: string;
    expiresAt: Date;
  } | null
): { auth: SessionResolver; lastDisableCookieCache: () => boolean | undefined } {
  let disableCookieCacheSeen: boolean | undefined;
  return {
    auth: {
      api: {
        getSession: async (input) => {
          disableCookieCacheSeen = input.query?.disableCookieCache;
          if (!session) {
            return null;
          }
          return {
            session,
            user: { id: session.userId },
          };
        },
      },
    },
    lastDisableCookieCache: () => disableCookieCacheSeen,
  };
}

describe("identity module", () => {
  let ctx: TestD1Context;
  let db: Database;

  beforeEach(() => {
    ctx = createTestD1();
    db = createDb(ctx.d1);
  });

  afterEach(() => {
    ctx.close();
  });

  describe("guards matrix & Suspension revocation", () => {
    it("rejects unauthenticated requests across all guards", async () => {
      const { auth } = makeStubAuth(null);
      const headers = new Headers();

      await expect(requireUser({ auth, db, headers })).rejects.toMatchObject({
        code: "UNAUTHENTICATED",
        status: 401,
      });
      await expect(requireMember({ auth, db, headers })).rejects.toMatchObject({
        code: "UNAUTHENTICATED",
        status: 401,
      });
      await expect(requireAdmin({ auth, db, headers })).rejects.toMatchObject({
        code: "UNAUTHENTICATED",
        status: 401,
      });
    });

    it("always disables cookieCache and checks D1 directly for member/admin roles", async () => {
      await seedUser(db, {
        id: "u-member",
        email: "m@clubinhu.test",
        role: "member",
      });
      const expiresAt = await seedSession(db, {
        id: "s-member",
        userId: "u-member",
        token: "tok-member",
      });

      const { auth, lastDisableCookieCache } = makeStubAuth({
        id: "s-member",
        userId: "u-member",
        token: "tok-member",
        expiresAt,
      });
      const headers = new Headers();

      const memberCtx = await requireMember({ auth, db, headers });
      expect(lastDisableCookieCache()).toBe(true);
      expect(memberCtx.user.role).toBe("member");

      await expect(requireAdmin({ auth, db, headers })).rejects.toMatchObject({
        code: "FORBIDDEN",
        status: 403,
      });
    });

    it("revokes member and admin access immediately when Suspension is active in D1", async () => {
      await seedUser(db, {
        id: "u-admin",
        email: "admin@clubinhu.test",
        role: "admin",
      });
      const expiresAt = await seedSession(db, {
        id: "s-admin",
        userId: "u-admin",
        token: "tok-admin",
      });

      const { auth } = makeStubAuth({
        id: "s-admin",
        userId: "u-admin",
        token: "tok-admin",
        expiresAt,
      });
      const headers = new Headers();

      expect(await hasActiveMembership(db, "u-admin")).toBe(true);
      await expect(requireAdmin({ auth, db, headers })).resolves.toBeDefined();

      // Suspensao ativada diretamente no D1 enquanto a sessao ainda existe.
      await db.insert(suspensions).values({
        id: "susp-1",
        userId: "u-admin",
        suspendedByAdminId: null,
        reason: "Violação das regras da comunidade",
        active: true,
        revokedAt: null,
        createdAt: new Date(),
      });

      expect(await hasActiveMembership(db, "u-admin")).toBe(false);

      // requireUser continua permitido (exportacao/privacidade/pagina de suspensao).
      const userCtx = await requireUser({ auth, db, headers });
      expect(userCtx.user.id).toBe("u-admin");
      expect(userCtx.suspensionReason).toBe(
        "Violação das regras da comunidade"
      );

      // requireMember e requireAdmin bloqueiam imediatamente.
      await expect(requireMember({ auth, db, headers })).rejects.toMatchObject({
        code: "SUSPENDED",
        status: 403,
      });
      await expect(requireAdmin({ auth, db, headers })).rejects.toMatchObject({
        code: "SUSPENDED",
        status: 403,
      });
    });

    it("rejects expired or deleted sessions even if stub returns cached session", async () => {
      await seedUser(db, { id: "u-1", email: "u1@clubinhu.test" });
      const past = new Date(Date.now() - 60_000);
      await seedSession(db, {
        id: "s-exp",
        userId: "u-1",
        token: "tok-exp",
        expiresAt: past,
      });

      const { auth } = makeStubAuth({
        id: "s-exp",
        userId: "u-1",
        token: "tok-exp",
        expiresAt: new Date(Date.now() + 60_000),
      });

      await expect(
        requireUser({ auth, db, headers: new Headers() })
      ).rejects.toMatchObject({
        code: "UNAUTHENTICATED",
        status: 401,
      });
    });
  });

  describe("invitations lifecycle & atomic concurrency", () => {
    it("restricts create, list, and revoke to Admin actors", async () => {
      await seedUser(db, {
        id: "admin-1",
        email: "admin@clubinhu.test",
        role: "admin",
      });
      const admin = makeAdminActor("admin-1");
      const member = makeMemberActor("member-1");

      await expect(createInvitation(db, member)).rejects.toThrow(IdentityError);
      await expect(listInvitations(db, member)).rejects.toThrow(IdentityError);
      await expect(revokeInvitation(db, member, "inv-1")).rejects.toThrow(
        IdentityError
      );

      const created = await createInvitation(db, admin, {
        maxUses: 2,
        expiresInDays: 7,
        note: "Nota secreta interna do admin",
      });
      expect(created.code).toMatch(/^[A-Z0-9]{12}$/);
      expect(created.status).toBe("active");

      const publicView = await validatePublicInvitation(db, created.code);
      expect(publicView.valid).toBe(true);
      expect(publicView.status).toBe("valid");
      expect(publicView).not.toHaveProperty("note");
      expect(publicView).not.toHaveProperty("createdByAdminId");
      expect(publicView).not.toHaveProperty("usesCount");
      expect(publicView).not.toHaveProperty("maxUses");

      const list = await listInvitations(db, admin);
      expect(list).toHaveLength(1);
      expect(list[0]?.note).toBe("Nota secreta interna do admin");

      const revoked = await revokeInvitation(db, admin, created.id);
      expect(revoked.status).toBe("revoked");

      const afterRevoke = await validatePublicInvitation(db, created.code);
      expect(afterRevoke).toEqual({ valid: false, status: "revoked" });
    });

    it("handles concurrent consumeInvitationAtomic calls so maxUses = 1 succeeds exactly once", async () => {
      await seedUser(db, {
        id: "admin-1",
        email: "admin@clubinhu.test",
        role: "admin",
      });
      const invite = await createInvitation(db, makeAdminActor("admin-1"), {
        maxUses: 1,
        expiresInDays: 3,
      });

      const results = await Promise.all([
        consumeInvitationAtomic(db, invite.code),
        consumeInvitationAtomic(db, invite.code),
        consumeInvitationAtomic(db, invite.code),
        consumeInvitationAtomic(db, invite.code),
      ]);

      const successes = results.filter((r) => r !== null);
      const failures = results.filter((r) => r === null);

      expect(successes).toHaveLength(1);
      expect(failures).toHaveLength(3);
      expect(successes[0]?.id).toBe(invite.id);

      const validation = await validatePublicInvitation(db, invite.code);
      expect(validation).toEqual({ valid: false, status: "exhausted" });
    });

    it("rejects expired and revoked invitations during atomic consumption", async () => {
      await seedUser(db, {
        id: "admin-1",
        email: "admin@clubinhu.test",
        role: "admin",
      });
      const admin = makeAdminActor("admin-1");
      const now = new Date();

      const invite = await createInvitation(
        db,
        admin,
        { maxUses: 5, expiresAt: new Date(now.getTime() + 60_000) },
        now
      );

      // Simula tempo futuro apos expiracao.
      const afterExpiry = new Date(now.getTime() + 120_000);
      expect(await validatePublicInvitation(db, invite.code, afterExpiry)).toEqual({
        valid: false,
        status: "expired",
      });
      expect(await consumeInvitationAtomic(db, invite.code, afterExpiry)).toBeNull();

      await revokeInvitation(db, admin, invite.id, now);
      expect(await consumeInvitationAtomic(db, invite.code, now)).toBeNull();
    });
  });

  describe("Better Auth invite_only enforcement", () => {
    it("blocks email/password signup without invitation in invite_only mode and ignores client role/invitedByInvitationId", async () => {
      await seedUser(db, {
        id: "admin-1",
        email: "admin@clubinhu.test",
        role: "admin",
      });
      const invite = await createInvitation(db, makeAdminActor("admin-1"), {
        maxUses: 1,
        expiresInDays: 7,
      });

      const emailSender = new InMemoryEmailSender();
      const auth = createAuth({ db, env: TEST_ENV, emailSender });

      // Tentativa sem convite -> bloqueado (403).
      const blockedRes = await auth.handler(
        new Request("https://clubinhu.test/api/auth/sign-up/email", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            origin: "https://clubinhu.test",
          },
          body: JSON.stringify({
            name: "Invasor",
            email: "invasor@clubinhu.test",
            password: "StrongPassword123!",
            role: "admin",
            invitedByInvitationId: "fake-id",
          }),
        })
      );
      expect(blockedRes.status).toBe(403);

      const noUser = await db
        .select()
        .from(users)
        .where(eq(users.email, "invasor@clubinhu.test"));
      expect(noUser).toHaveLength(0);

      // Tentativa com convite valido via header e payload malicioso de role='admin'.
      const allowedRes = await auth.handler(
        new Request("https://clubinhu.test/api/auth/sign-up/email", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            origin: "https://clubinhu.test",
            [INVITE_HEADER_NAME]: invite.code,
          },
          body: JSON.stringify({
            name: "Ana Criadora",
            email: "ana@clubinhu.test",
            password: "StrongPassword123!",
            role: "admin",
            invitedByInvitationId: "forged-id",
          }),
        })
      );
      expect(allowedRes.status).toBe(200);

      const [createdUser] = await db
        .select()
        .from(users)
        .where(eq(users.email, "ana@clubinhu.test"));
      expect(createdUser).toBeDefined();
      expect(createdUser?.role).toBe("member");
      expect(createdUser?.invitedByInvitationId).toBe(invite.id);
      expect(emailSender.sent).toHaveLength(1);
      expect(emailSender.sent[0]?.to).toBe("ana@clubinhu.test");

      // Reuso do mesmo convite (maxUses = 1) -> bloqueado.
      const reuseRes = await auth.handler(
        new Request("https://clubinhu.test/api/auth/sign-up/email", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            origin: "https://clubinhu.test",
            cookie: `${INVITE_COOKIE_NAME}=${invite.code}`,
          },
          body: JSON.stringify({
            name: "Segundo",
            email: "segundo@clubinhu.test",
            password: "StrongPassword123!",
          }),
        })
      );
      expect(reuseRes.status).toBe(403);
    });

    it("allows signup without invitation in open mode while still forcing role=member", async () => {
      const emailSender = new InMemoryEmailSender();
      const auth = createAuth({
        db,
        env: { ...TEST_ENV, ACCESS_MODE: "open" },
        emailSender,
      });

      const res = await auth.handler(
        new Request("https://clubinhu.test/api/auth/sign-up/email", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            origin: "https://clubinhu.test",
          },
          body: JSON.stringify({
            name: "Bruno Aberto",
            email: "bruno@clubinhu.test",
            password: "StrongPassword123!",
            role: "admin",
          }),
        })
      );
      expect(res.status).toBe(200);

      const [created] = await db
        .select()
        .from(users)
        .where(eq(users.email, "bruno@clubinhu.test"));
      expect(created?.role).toBe("member");
      expect(created?.invitedByInvitationId).toBeNull();
    });

    it("shares the login attempt counter between Worker isolates", async () => {
      const newIsolate = () =>
        createAuth({
          db,
          env: TEST_ENV,
          emailSender: new InMemoryEmailSender(),
        }).options.rateLimit.customStorage;
      const rule = { window: 60, max: 2 };

      expect((await newIsolate().consume("ip|/x", rule)).allowed).toBe(true);
      expect((await newIsolate().consume("ip|/x", rule)).allowed).toBe(true);
      const blocked = await newIsolate().consume("ip|/x", rule);
      expect(blocked.allowed).toBe(false);
      expect(blocked.retryAfter).toBeGreaterThan(0);
    });

    it("blocks OAuth user creation without invitation in invite_only mode", async () => {
      const emailSender = new InMemoryEmailSender();
      const auth = createAuth({ db, env: TEST_ENV, emailSender });
      const internal = await auth.$context;

      await expect(
        internal.internalAdapter.createOAuthUser(
          {
            name: "OAuth Sem Convite",
            email: "oauth-blocked@clubinhu.test",
            emailVerified: true,
          },
          {
            providerId: "google",
            accountId: "google-sub-123",
          }
        )
      ).rejects.toThrow();

      const rows = await db
        .select()
        .from(users)
        .where(eq(users.email, "oauth-blocked@clubinhu.test"));
      expect(rows).toHaveLength(0);
    });

    it("allows only one winner when two sign-up requests race for a maxUses=1 invitation", async () => {
      await seedUser(db, {
        id: "admin-1",
        email: "admin@clubinhu.test",
        role: "admin",
      });
      const invite = await createInvitation(db, makeAdminActor("admin-1"), {
        maxUses: 1,
        expiresInDays: 7,
      });

      const emailSender = new InMemoryEmailSender();
      const auth = createAuth({ db, env: TEST_ENV, emailSender });

      const req1 = auth.handler(
        new Request("https://clubinhu.test/api/auth/sign-up/email", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            origin: "https://clubinhu.test",
            [INVITE_HEADER_NAME]: invite.code,
          },
          body: JSON.stringify({
            name: "Corrida Um",
            email: "race1@clubinhu.test",
            password: "StrongPassword123!",
          }),
        })
      );
      const req2 = auth.handler(
        new Request("https://clubinhu.test/api/auth/sign-up/email", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            origin: "https://clubinhu.test",
            [INVITE_HEADER_NAME]: invite.code,
          },
          body: JSON.stringify({
            name: "Corrida Dois",
            email: "race2@clubinhu.test",
            password: "StrongPassword123!",
          }),
        })
      );

      const [res1, res2] = await Promise.all([req1, req2]);
      const statuses = [res1.status, res2.status].sort();
      expect(statuses[0]).toBe(200);
      expect([403, 409]).toContain(statuses[1]);

      const raceUsers = await db
        .select()
        .from(users)
        .where(eq(users.invitedByInvitationId, invite.id));
      expect(raceUsers).toHaveLength(1);
    });

    it("releases consumed invitation slot if user insert fails with non-APIError and clears invite cookie on success", async () => {
      await seedUser(db, {
        id: "admin-1",
        email: "admin@clubinhu.test",
        role: "admin",
      });
      const invite = await createInvitation(db, makeAdminActor("admin-1"), {
        maxUses: 2,
        expiresInDays: 7,
      });

      const emailSender = new InMemoryEmailSender();
      const auth = createAuth({ db, env: TEST_ENV, emailSender });

      // Injeta falha SQLite nao-APIError apenas no INSERT em users para simular queda transitoria no D1.
      ctx.sqlite.exec(`
        CREATE TRIGGER trg_fail_user_insert_once
        BEFORE INSERT ON users
        WHEN NEW.email = 'transient-fail@clubinhu.test'
        BEGIN
          SELECT RAISE(ABORT, 'simulated D1 failure');
        END;
      `);

      const failedRes = await auth.handler(
        new Request("https://clubinhu.test/api/auth/sign-up/email", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            origin: "https://clubinhu.test",
            [INVITE_HEADER_NAME]: invite.code,
          },
          body: JSON.stringify({
            name: "Falha Transitoria",
            email: "transient-fail@clubinhu.test",
            password: "StrongPassword123!",
          }),
        })
      );
      expect(failedRes.status).toBeGreaterThanOrEqual(400);

      // A vaga consumida precisa ter sido devolvida exatamente 1 vez (usesCount continua 0).
      const afterFail = await listInvitations(db, makeAdminActor("admin-1"));
      expect(afterFail[0]?.usesCount).toBe(0);

      // Cadastro valido subsequente usando cookie limpa o cookie no response e consome exatamente 1 vaga.
      const okRes = await auth.handler(
        new Request("https://clubinhu.test/api/auth/sign-up/email", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            origin: "https://clubinhu.test",
            cookie: `${INVITE_COOKIE_NAME}=${invite.code}`,
          },
          body: JSON.stringify({
            name: "Sucesso Limpo",
            email: "ok-clear@clubinhu.test",
            password: "StrongPassword123!",
          }),
        })
      );
      expect(okRes.status).toBe(200);
      expect(
        okRes.headers
          .getSetCookie()
          .some(
            (c) =>
              c.startsWith(`${INVITE_COOKIE_NAME}=`) && c.includes("Max-Age=0")
          )
      ).toBe(true);

      const afterOk = await listInvitations(db, makeAdminActor("admin-1"));
      expect(afterOk[0]?.usesCount).toBe(1);
    });
  });

  describe("profiles & directory search", () => {
    it("normalizes @handle, validates niches and blocks javascript:/data: URLs", async () => {
      await seedUser(db, { id: "u-1", email: "u1@clubinhu.test" });

      await expect(
        upsertProfile(db, "u-1", {
          handle: "@Ana_Creator",
          displayName: "Ana",
          niche: "social_media",
          instagramUrl: "javascript:alert(1)",
        })
      ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });

      await expect(
        upsertProfile(db, "u-1", {
          handle: "@Ana_Creator",
          displayName: "Ana",
          niche: "social_media",
          websiteUrl: "data:text/html,<script>alert(1)</script>",
        })
      ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });

      const profile = await upsertProfile(db, "u-1", {
        handle: "@Ana_Creator",
        displayName: "Ana Creator",
        bio: "Estratégia de conteúdo.",
        niche: "social_media",
        instagramUrl: "https://instagram.com/anacreator",
        websiteUrl: "https://anacreator.com.br",
      });

      expect(profile.handle).toBe("ana_creator");
      expect(profile.instagramUrl).toBe("https://instagram.com/anacreator");
      expect(profile.tiktokUrl).toBeNull();
    });

    it("prevents IDOR on avatarMediaId and searches directory excluding suspended users", async () => {
      await seedUser(db, { id: "u-1", email: "u1@clubinhu.test" });
      await seedUser(db, { id: "u-2", email: "u2@clubinhu.test" });

      const avatarId = crypto.randomUUID();
      await db.insert(mediaAssets).values({
        id: avatarId,
        ownerUserId: "u-2",
        purpose: "avatar",
        source: "r2",
        storageKey: "avatars/u2.png",
        mimeType: "image/png",
        sizeBytes: 1200,
        status: "pending",
        createdAt: new Date(),
      });

      // u-1 nao pode usar avatar de u-2.
      await expect(
        upsertProfile(db, "u-1", {
          handle: "user1",
          displayName: "User Um",
          niche: "creator",
          avatarMediaId: avatarId,
        })
      ).rejects.toMatchObject({ code: "INVALID_MEDIA" });

      await upsertProfile(db, "u-1", {
        handle: "carol_mkt",
        displayName: "Carol Marketing",
        niche: "agencia",
      });
      await upsertProfile(db, "u-2", {
        handle: "diego_video",
        displayName: "Diego Video",
        niche: "audiovisual",
      });

      // Suspende u-2: deve sumir do diretorio e da busca por @handle.
      await db.insert(suspensions).values({
        id: "susp-u2",
        userId: "u-2",
        suspendedByAdminId: null,
        reason: "Spam",
        active: true,
        createdAt: new Date(),
      });

      expect(await getProfileByHandle(db, "@diego_video")).toBeNull();
      expect(await getProfileByHandle(db, "@CAROL_MKT")).not.toBeNull();

      const results = await searchDirectory(db, { query: "@carol" });
      expect(results).toHaveLength(1);
      expect(results[0]?.handle).toBe("carol_mkt");

      const [carol] = results;
      expect(
        await searchDirectory(db, { excludeUserId: carol?.userId })
      ).not.toContainEqual(expect.objectContaining({ handle: "carol_mkt" }));

      const wildcardResults = await searchDirectory(db, { query: "%" });
      expect(wildcardResults).toHaveLength(0);
    });

    it("marks previous avatar as pending_delete and new avatar as attached when replaced", async () => {
      await seedUser(db, { id: "u-avatar", email: "avatar@clubinhu.test" });

      const firstAvatarId = crypto.randomUUID();
      const secondAvatarId = crypto.randomUUID();
      const now = new Date();
      await db.insert(mediaAssets).values([
        {
          id: firstAvatarId,
          ownerUserId: "u-avatar",
          purpose: "avatar",
          source: "r2",
          storageKey: "avatar/u-avatar/first.png",
          mimeType: "image/png",
          sizeBytes: 1000,
          status: "pending",
          createdAt: now,
        },
        {
          id: secondAvatarId,
          ownerUserId: "u-avatar",
          purpose: "avatar",
          source: "r2",
          storageKey: "avatar/u-avatar/second.png",
          mimeType: "image/png",
          sizeBytes: 2000,
          status: "pending",
          createdAt: now,
        },
      ]);

      await upsertProfile(db, "u-avatar", {
        handle: "avatar_user",
        displayName: "Avatar User",
        niche: "creator",
        avatarMediaId: firstAvatarId,
      });

      const [firstAfterAttach] = await db
        .select()
        .from(mediaAssets)
        .where(eq(mediaAssets.id, firstAvatarId));
      expect(firstAfterAttach?.status).toBe("attached");

      await upsertProfile(db, "u-avatar", {
        handle: "avatar_user",
        displayName: "Avatar User",
        niche: "creator",
        avatarMediaId: secondAvatarId,
      });

      const [firstAfterReplace] = await db
        .select()
        .from(mediaAssets)
        .where(eq(mediaAssets.id, firstAvatarId));
      const [secondAfterReplace] = await db
        .select()
        .from(mediaAssets)
        .where(eq(mediaAssets.id, secondAvatarId));

      expect(firstAfterReplace?.status).toBe("pending_delete");
      expect(firstAfterReplace?.ownerUserId).toBeNull();
      expect(secondAfterReplace?.status).toBe("attached");
    });
  });
});
