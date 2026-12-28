import type { BetterAuthPlugin, User } from "better-auth";
import {
  APIError,
  createAuthEndpoint,
  createAuthMiddleware,
  isAPIError,
  originCheck,
  sendVerificationEmailFn,
} from "better-auth/api";
import { z } from "zod";
import { isPlaceholderName } from "@/lib/account-emails";

const COOKIE = "pending_sign_up";
const COOKIE_MAX_AGE_SECONDS = 7 * 24 * 60 * 60;

export const NO_PENDING_SIGN_UP = "NO_PENDING_SIGN_UP";

const createdUserSchema = z.object({ user: z.object({ id: z.string() }) });

/** O valor do cookie: o id da conta e, depois de uma correcao, o que foi digitado. */
function parsePending(
  value: string | null | undefined | false
): { userId: string; typedEmail?: string } | null {
  const [userId, typedEmail] = value ? value.split(" ") : [];
  return userId ? { userId, typedEmail } : null;
}

/**
 * O navegador que criou a conta guarda um cookie assinado ate o e-mail ser
 * confirmado. Com ele a pessoa ve para onde foi o link e corrige o endereco
 * sem gastar outro convite.
 */
export function pendingSignUp(options: {
  /** O endereco novo ja tem conta: quem avisa e o e-mail, nunca a tela. */
  onExistingUser: (user: User) => Promise<void>;
}) {
  return {
    id: "pending-sign-up",
    endpoints: {
      getPendingSignUp: createAuthEndpoint(
        "/pending-sign-up/status",
        { method: "GET" },
        async (ctx) => {
          const cookie = ctx.context.createAuthCookie(COOKIE);
          const pending = parsePending(
            await ctx.getSignedCookie(cookie.name, ctx.context.secret)
          );
          const user = pending
            ? await ctx.context.internalAdapter.findUserById(pending.userId)
            : null;
          return ctx.json({
            email:
              pending && user && !user.emailVerified
                ? (pending.typedEmail ?? user.email)
                : null,
          });
        }
      ),
      changePendingEmail: createAuthEndpoint(
        "/pending-sign-up/change-email",
        {
          method: "POST",
          body: z.object({
            email: z.string().trim().toLowerCase().pipe(z.email()),
            callbackURL: z.string(),
          }),
          use: [originCheck((ctx) => ctx.body.callbackURL)],
        },
        async (ctx) => {
          const cookie = ctx.context.createAuthCookie(COOKIE, {
            maxAge: COOKIE_MAX_AGE_SECONDS,
          });
          const pending = parsePending(
            await ctx.getSignedCookie(cookie.name, ctx.context.secret)
          );
          const user = pending
            ? await ctx.context.internalAdapter.findUserById(pending.userId)
            : null;
          if (!user || user.emailVerified) {
            throw new APIError("NOT_FOUND", {
              code: NO_PENDING_SIGN_UP,
              message: "Nenhuma conta esperando confirmação neste navegador.",
            });
          }

          const { email } = ctx.body;
          // Vale para qualquer resposta: se a tela voltasse ao endereco antigo
          // so quando o novo tem dono, recarregar contaria que a conta existe.
          await ctx.setSignedCookie(
            cookie.name,
            `${user.id} ${email}`,
            ctx.context.secret,
            cookie.attributes
          );
          const taken =
            email === user.email
              ? null
              : await ctx.context.internalAdapter.findUserByEmail(email);
          const updated =
            taken || email === user.email
              ? user
              : await ctx.context.internalAdapter.updateUser(user.id, {
                  email,
                  ...(isPlaceholderName(user)
                    ? { name: email.split("@")[0] }
                    : {}),
                });

          // A falha no envio tambem responde igual, com ou sem dono do endereco.
          try {
            await (taken
              ? options.onExistingUser(taken.user)
              : sendVerificationEmailFn(ctx, { ...user, ...updated, email }));
            return ctx.json({ sent: true });
          } catch (error) {
            ctx.context.logger.error("Failed to send pending email", error);
            return ctx.json({ sent: false });
          }
        }
      ),
    },
    hooks: {
      after: [
        {
          // Conta ja confirmada nao recebe outro link; recebe o aviso de que existe.
          matcher: (ctx) => ctx.path === "/send-verification-email",
          handler: createAuthMiddleware(async (ctx) => {
            if (isAPIError(ctx.context.returned)) {
              return;
            }
            const email = z
              .object({ email: z.string() })
              .safeParse(ctx.body).data?.email;
            const found = email
              ? await ctx.context.internalAdapter.findUserByEmail(email)
              : null;
            if (found?.user.emailVerified) {
              await ctx.context.runInBackgroundOrAwait(
                options.onExistingUser(found.user)
              );
            }
          }),
        },
        {
          matcher: (ctx) =>
            ctx.path === "/sign-up/email" || ctx.path === "/sign-in/email",
          handler: createAuthMiddleware(async (ctx) => {
            const { returned } = ctx.context;
            let userId: string | undefined;
            if (ctx.path === "/sign-up/email") {
              userId = createdUserSchema.safeParse(returned).data?.user.id;
            } else if (
              // So chega aqui quem acertou a senha.
              isAPIError(returned) &&
              returned.body?.code === "EMAIL_NOT_VERIFIED"
            ) {
              const email = z
                .object({ email: z.string() })
                .safeParse(ctx.body).data?.email;
              const found = email
                ? await ctx.context.internalAdapter.findUserByEmail(email)
                : null;
              userId = found?.user.id;
            }
            if (!userId) {
              return;
            }
            const cookie = ctx.context.createAuthCookie(COOKIE, {
              maxAge: COOKIE_MAX_AGE_SECONDS,
            });
            await ctx.setSignedCookie(
              cookie.name,
              userId,
              ctx.context.secret,
              cookie.attributes
            );
          }),
        },
      ],
    },
  } satisfies BetterAuthPlugin;
}
