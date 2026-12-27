import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { parseCookies } from "better-auth/cookies";
import { nextCookies } from "better-auth/next-js";
import { eq } from "drizzle-orm";
import { z } from "zod";
import type { Database } from "@/db";
import * as schema from "@/db/schema";
import {
  confirmEmailMessage,
  existingAccountMessage,
  resetPasswordMessage,
} from "@/lib/account-emails";
import { type EnvSource, getAccessMode, getAuthEnv } from "@/lib/env";
import { sha256Hex } from "@/lib/crypto";
import { pendingSignUp } from "@/lib/pending-sign-up";
import { checkD1RateLimit } from "@/lib/rate-limit";
import type { EmailMessage, EmailSender } from "@/lib/seams/email-sender";
import { recordAccessLog } from "@/modules/compliance";
import {
  consumeInvitationAtomic,
  releaseInvitationUse,
  validatePublicInvitation,
} from "@/modules/identity";

export const INVITE_COOKIE_NAME = "clubinhu_invite_code";
export const INVITE_HEADER_NAME = "x-invitation-code";

const HOUR_SECONDS = 60 * 60;
/** Por conta: sem isso, trocar de IP bastaria para encher a caixa de alguem. */
const ACCOUNT_EMAILS_PER_HOUR = 8;

const invitationBodySchema = z.object({
  invitationCode: z.string().trim().min(1).max(64).optional(),
});

function extractInvitationCode(
  headers: Headers | undefined,
  body: unknown
): string | null {
  const fromHeader = headers?.get(INVITE_HEADER_NAME)?.trim();
  if (fromHeader && fromHeader.length > 0) {
    return fromHeader;
  }

  const cookieHeader = headers?.get("cookie");
  if (cookieHeader) {
    const cookies = parseCookies(cookieHeader);
    const fromCookie = cookies.get(INVITE_COOKIE_NAME)?.trim();
    if (fromCookie && fromCookie.length > 0) {
      return fromCookie;
    }
  }

  const parsedBody = invitationBodySchema.safeParse(body);
  if (parsedBody.success && parsedBody.data.invitationCode) {
    return parsedBody.data.invitationCode;
  }

  return null;
}

export interface CreateAuthParams {
  db: Database;
  env: EnvSource;
  emailSender: EmailSender;
  /** `waitUntil` do Worker: a resposta nao espera o envio, nem denuncia por ele quem tem conta. */
  runInBackground?: (task: Promise<unknown>) => void;
}

// Factory pura por requisicao: zero singleton em escopo de modulo (Cloudflare Workers).
export function createAuth({
  db,
  env,
  emailSender,
  runInBackground,
}: CreateAuthParams) {
  const authEnv = getAuthEnv(env);
  const accessMode = getAccessMode(env);
  const isSecure = authEnv.BETTER_AUTH_URL.startsWith("https://");
  const trustedOrigin = new URL(authEnv.BETTER_AUTH_URL).origin;

  // Escopo local desta instancia createAuth() para compensacao de convite em qualquer falha
  // (incluindo erros nao-APIError) e limpeza do cookie mesmo em respostas Response (redirects OAuth).
  interface InviteRequestState {
    consumedInvitationId?: string;
    completed?: boolean;
  }
  const inviteStateByRequest = new WeakMap<Request, InviteRequestState>();
  const pendingInviteByContext = new WeakMap<object, string>();
  const completedInviteContexts = new WeakSet<object>();

  function buildClearInviteCookie(): string {
    return [
      `${INVITE_COOKIE_NAME}=`,
      "Path=/",
      "Max-Age=0",
      "HttpOnly",
      "SameSite=Lax",
      ...(isSecure ? ["Secure"] : []),
    ].join("; ");
  }

  function appendClearInviteCookie(response: Response): Response {
    const existingSetCookies = response.headers.getSetCookie();
    const alreadyCleared = existingSetCookies.some((cookie) =>
      cookie.startsWith(`${INVITE_COOKIE_NAME}=;`)
    );
    if (alreadyCleared) {
      return response;
    }
    const headers = new Headers(response.headers);
    headers.append("set-cookie", buildClearInviteCookie());
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  }

  async function sendAccountEmail(
    userId: string,
    message: EmailMessage
  ): Promise<void> {
    const { allowed } = await checkD1RateLimit(db, {
      key: `auth-email:${userId}`,
      maxRequests: ACCOUNT_EMAILS_PER_HOUR,
      windowMs: HOUR_SECONDS * 1000,
    });
    if (allowed) {
      await emailSender.send(message);
    }
  }

  async function tellExistingUser(user: {
    id: string;
    name: string;
    email: string;
  }): Promise<void> {
    await sendAccountEmail(user.id, existingAccountMessage(user, trustedOrigin));
  }

  const rawAuth = betterAuth({
    appName: "O Grupinho",
    secret: authEnv.BETTER_AUTH_SECRET,
    baseURL: authEnv.BETTER_AUTH_URL,
    trustedOrigins: [trustedOrigin],
    database: drizzleAdapter(db, {
      provider: "sqlite",
      schema: {
        user: schema.users,
        session: schema.sessions,
        account: schema.accounts,
        verification: schema.verifications,
      },
    }),
    user: {
      additionalFields: {
        role: {
          type: "string",
          required: false,
          defaultValue: "member",
          input: false,
        },
        invitedByInvitationId: {
          type: "string",
          required: false,
          defaultValue: null,
          input: false,
        },
      },
    },
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      autoSignIn: false,
      minPasswordLength: 8,
      maxPasswordLength: 128,
      resetPasswordTokenExpiresIn: HOUR_SECONDS,
      // Quem troca a senha pode ter perdido o controle da conta: sai de todo lugar.
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user, url }) => {
        await sendAccountEmail(user.id, resetPasswordMessage(user, url));
      },
      onPasswordReset: async ({ user }, request) => {
        // O link so chega na caixa da pessoa, entao tambem confirma o e-mail.
        await db
          .update(schema.users)
          .set({ emailVerified: true })
          .where(eq(schema.users.id, user.id));
        await recordAccessLog(db, {
          userId: user.id,
          action: "auth.password.reset",
          ipAddress: request?.headers.get("cf-connecting-ip") ?? null,
          userAgent: request?.headers.get("user-agent") ?? null,
        });
      },
      onExistingUserSignUp: async ({ user }) => {
        await tellExistingUser(user);
      },
    },
    emailVerification: {
      sendOnSignUp: true,
      autoSignInAfterVerification: true,
      expiresIn: 24 * HOUR_SECONDS,
      sendVerificationEmail: async ({ user, url }) => {
        await sendAccountEmail(user.id, confirmEmailMessage(user, url));
      },
    },
    ...(authEnv.GOOGLE_CLIENT_ID && authEnv.GOOGLE_CLIENT_SECRET
      ? {
          socialProviders: {
            google: {
              clientId: authEnv.GOOGLE_CLIENT_ID,
              clientSecret: authEnv.GOOGLE_CLIENT_SECRET,
            },
          },
        }
      : {}),
    // Na memoria do Worker cada maquina contaria do zero. No D1 vale para todas.
    // Por IP com folga: operadora de celular poe muita gente no mesmo IP.
    rateLimit: {
      customRules: {
        "/sign-in/email": { window: 15 * 60, max: 20 },
        "/sign-in/social": { window: 60, max: 30 },
        "/sign-up/email": { window: 60 * 60, max: 20 },
        "/send-verification-email": { window: 60 * 60, max: 5 },
        "/pending-sign-up/change-email": { window: 60 * 60, max: 5 },
        "/pending-sign-up/status": false,
        "/request-password-reset": { window: 60 * 60, max: 10 },
        "/reset-password": { window: 15 * 60, max: 20 },
        "/get-session": false,
        "/sign-out": false,
        "/callback/*": false,
      },
      customStorage: {
        async consume(key, rule) {
          const decision = await checkD1RateLimit(db, {
            key: `auth:${await sha256Hex(key)}`,
            maxRequests: rule.max,
            windowMs: rule.window * 1000,
          });
          return {
            allowed: decision.allowed,
            retryAfter: decision.allowed ? null : decision.retryAfterSeconds,
          };
        },
      },
    },
    account: {
      encryptOAuthTokens: true,
    },
    session: {
      cookieCache: {
        enabled: true,
        maxAge: 5 * 60,
      },
    },
    advanced: {
      // O padrao ja confere; explicito, vale tambem nos testes.
      disableOriginCheck: false,
      ...(runInBackground
        ? { backgroundTasks: { handler: runInBackground } }
        : {}),
      ipAddress: {
        ipAddressHeaders: ["cf-connecting-ip"],
      },
      useSecureCookies: isSecure,
      defaultCookieAttributes: {
        httpOnly: true,
        sameSite: "lax",
        secure: isSecure,
      },
      database: {
        generateId: () => crypto.randomUUID(),
      },
    },
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        if (accessMode !== "invite_only" || ctx.path !== "/sign-up/email") {
          return;
        }
        // Bloqueia antes de sign-up.mjs para retornar 403 real (sem mascara anti-enumeracao 200)
        // e evitar gasto de CPU em hash de senha para requisicoes sem convite valido.
        const rawCode = extractInvitationCode(ctx.headers, ctx.body);
        if (!rawCode) {
          throw new APIError("FORBIDDEN", {
            message: "Um convite válido é obrigatório para criar conta.",
          });
        }
        const validation = await validatePublicInvitation(db, rawCode);
        if (!validation.valid) {
          throw new APIError("FORBIDDEN", {
            message: "Convite inválido, expirado ou esgotado.",
          });
        }
      }),
      after: createAuthMiddleware(async (ctx) => {
        const pendingId = pendingInviteByContext.get(ctx);
        if (pendingId && !completedInviteContexts.has(ctx)) {
          pendingInviteByContext.delete(ctx);
          await releaseInvitationUse(db, pendingId);
          return;
        }
        if (completedInviteContexts.has(ctx)) {
          completedInviteContexts.delete(ctx);
          ctx.setCookie(INVITE_COOKIE_NAME, "", {
            path: "/",
            maxAge: 0,
            httpOnly: true,
            sameSite: "lax",
            secure: isSecure,
          });
        }
      }),
    },
    databaseHooks: {
      user: {
        create: {
          before: async (user, ctx) => {
            // Nunca aceitar role ou invitedByInvitationId vindos do cliente.
            let consumedInvitationId: string | null = null;

            if (accessMode === "invite_only") {
              const rawCode = extractInvitationCode(ctx?.headers, ctx?.body);
              if (!rawCode) {
                throw new APIError("FORBIDDEN", {
                  message: "Um convite válido é obrigatório para criar conta.",
                });
              }

              // Evita consumir uma vaga de convite se o e-mail ja estiver cadastrado.
              const normalizedEmail = user.email.trim().toLowerCase();
              const [existingUser] = await db
                .select({ id: schema.users.id })
                .from(schema.users)
                .where(eq(schema.users.email, normalizedEmail))
                .limit(1);

              if (existingUser) {
                throw new APIError("UNPROCESSABLE_ENTITY", {
                  message: "Já existe uma conta cadastrada com este e-mail.",
                });
              }

              const consumed = await consumeInvitationAtomic(db, rawCode);
              if (!consumed) {
                // Em /sign-up/email, 409 evita que Better Auth mascare a corrida como 200 sintetico.
                const isEmailSignUp = ctx?.path === "/sign-up/email";
                throw new APIError(isEmailSignUp ? "CONFLICT" : "FORBIDDEN", {
                  message: "Convite inválido, expirado ou esgotado.",
                });
              }

              consumedInvitationId = consumed.id;
              const reqState = ctx?.request
                ? inviteStateByRequest.get(ctx.request)
                : undefined;
              if (reqState) {
                reqState.consumedInvitationId = consumed.id;
              } else if (ctx) {
                pendingInviteByContext.set(ctx, consumed.id);
              }
            }

            return {
              data: {
                ...user,
                role: "member",
                invitedByInvitationId: consumedInvitationId,
              },
            };
          },
          after: async (user, ctx) => {
            const reqState = ctx?.request
              ? inviteStateByRequest.get(ctx.request)
              : undefined;
            if (reqState) {
              reqState.completed = true;
            } else if (ctx) {
              pendingInviteByContext.delete(ctx);
              completedInviteContexts.add(ctx);
            }
            const ipAddress = ctx?.headers?.get("cf-connecting-ip") ?? null;
            const userAgent = ctx?.headers?.get("user-agent") ?? null;
            await recordAccessLog(db, {
              userId: user.id,
              action: "auth.user.created",
              ipAddress,
              userAgent,
              metadata: {
                accessMode,
                hasInvitation: Boolean(user.invitedByInvitationId),
              },
            });
          },
        },
      },
      session: {
        create: {
          after: async (session, ctx) => {
            const ipAddress =
              session.ipAddress ??
              ctx?.headers?.get("cf-connecting-ip") ??
              null;
            const userAgent =
              session.userAgent ?? ctx?.headers?.get("user-agent") ?? null;
            await recordAccessLog(db, {
              userId: session.userId,
              action: "auth.session.created",
              ipAddress,
              userAgent,
            });
          },
        },
      },
    },
    // nextCookies fica por ultimo: e ele que entrega os cookies dos outros.
    plugins: [
      pendingSignUp({ onExistingUser: tellExistingUser }),
      nextCookies(),
    ],
  });

  const wrappedHandler = async (request: Request): Promise<Response> => {
    const state: InviteRequestState = {};
    inviteStateByRequest.set(request, state);
    let response: Response | undefined;
    try {
      response = await rawAuth.handler(request);
      if (state.completed) {
        return appendClearInviteCookie(response);
      }
      return response;
    } finally {
      if (state.consumedInvitationId && !state.completed) {
        await releaseInvitationUse(db, state.consumedInvitationId);
      }
      inviteStateByRequest.delete(request);
    }
  };

  return {
    ...rawAuth,
    handler: wrappedHandler,
  };
}

export type Auth = ReturnType<typeof createAuth>;
