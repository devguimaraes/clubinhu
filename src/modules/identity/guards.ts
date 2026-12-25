import { and, eq, gt } from "drizzle-orm";
import type { Database } from "@/db";
import type { UserRole } from "@/db/constants";
import { sessions, suspensions, users } from "@/db/schema";
import { IdentityError } from "./errors";

export interface AuthenticatedUser {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  image: string | null;
  role: UserRole;
  invitedByInvitationId: string | null;
}

export interface AuthenticatedSession {
  id: string;
  userId: string;
  token: string;
  expiresAt: Date;
}

export interface AuthSessionContext {
  user: AuthenticatedUser;
  session: AuthenticatedSession;
  suspensionReason: string | null;
}

export interface SessionResolver {
  api: {
    getSession: (input: {
      headers: Headers;
      query?: { disableCookieCache?: boolean };
    }) => Promise<{
      session: { id: string; userId: string; token: string; expiresAt: Date };
      user: { id: string };
    } | null>;
  };
}

export interface GuardInput {
  auth: SessionResolver;
  db: Database;
  headers: Headers;
  now?: Date;
}

export async function getActiveSuspension(
  db: Database,
  userId: string
): Promise<{ id: string; reason: string; createdAt: Date } | null> {
  const [row] = await db
    .select({
      id: suspensions.id,
      reason: suspensions.reason,
      createdAt: suspensions.createdAt,
    })
    .from(suspensions)
    .where(and(eq(suspensions.userId, userId), eq(suspensions.active, true)))
    .limit(1);

  return row ?? null;
}

export async function hasActiveMembership(
  db: Database,
  userId: string
): Promise<boolean> {
  const [userRow] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  if (!userRow) {
    return false;
  }

  const activeSuspension = await getActiveSuspension(db, userId);
  return activeSuspension === null;
}

export async function requireUser(
  input: GuardInput
): Promise<AuthSessionContext> {
  const now = input.now ?? new Date();

  // Desabilita cookieCache para sempre validar contra o D1 (revogacao imediata).
  const rawSession = await input.auth.api.getSession({
    headers: input.headers,
    query: { disableCookieCache: true },
  });

  if (!rawSession?.session?.id || !rawSession.user?.id) {
    throw new IdentityError(
      "UNAUTHENTICATED",
      401,
      "Você precisa entrar para acessar esta área."
    );
  }

  const [row] = await input.db
    .select({
      sessionId: sessions.id,
      sessionUserId: sessions.userId,
      sessionToken: sessions.token,
      sessionExpiresAt: sessions.expiresAt,
      userId: users.id,
      userName: users.name,
      userEmail: users.email,
      userEmailVerified: users.emailVerified,
      userImage: users.image,
      userRole: users.role,
      invitedByInvitationId: users.invitedByInvitationId,
    })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(
      and(
        eq(sessions.id, rawSession.session.id),
        eq(sessions.userId, rawSession.user.id),
        gt(sessions.expiresAt, now)
      )
    )
    .limit(1);

  if (!row) {
    throw new IdentityError(
      "UNAUTHENTICATED",
      401,
      "Sua sessão expirou. Entre novamente para continuar."
    );
  }

  const activeSuspension = await getActiveSuspension(input.db, row.userId);

  return {
    user: {
      id: row.userId,
      name: row.userName,
      email: row.userEmail,
      emailVerified: row.userEmailVerified,
      image: row.userImage,
      role: row.userRole,
      invitedByInvitationId: row.invitedByInvitationId,
    },
    session: {
      id: row.sessionId,
      userId: row.sessionUserId,
      token: row.sessionToken,
      expiresAt: row.sessionExpiresAt,
    },
    suspensionReason: activeSuspension?.reason ?? null,
  };
}

export function assertMember(ctx: AuthSessionContext): AuthSessionContext {
  if (ctx.suspensionReason !== null) {
    throw new IdentityError(
      "SUSPENDED",
      403,
      "Sua conta está suspensa temporariamente.",
      { reason: ctx.suspensionReason }
    );
  }

  return ctx;
}

export function assertAdmin(ctx: AuthSessionContext): AuthSessionContext {
  assertMember(ctx);

  if (ctx.user.role !== "admin") {
    throw new IdentityError(
      "FORBIDDEN",
      403,
      "Acesso restrito à administração do Grupinho."
    );
  }

  return ctx;
}

export async function requireMember(
  input: GuardInput
): Promise<AuthSessionContext> {
  return assertMember(await requireUser(input));
}

export async function requireAdmin(
  input: GuardInput
): Promise<AuthSessionContext> {
  return assertAdmin(await requireUser(input));
}
