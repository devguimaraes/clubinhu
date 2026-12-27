import { redirect } from "next/navigation";
import {
  getServerSessionContext,
  requireServerAdmin,
  requireServerCardholder,
  requireServerMember,
  type RuntimeContext,
} from "@/lib/runtime";
import {
  type AuthSessionContext,
  IdentityError,
  type PublicProfile,
} from "@/modules/identity";

function buildLoginRedirect(nextPath: string): string {
  const safeNext =
    nextPath.startsWith("/") &&
    !nextPath.startsWith("//") &&
    !nextPath.includes("\\")
      ? nextPath
      : "/feed";
  return `/entrar?next=${encodeURIComponent(safeNext)}`;
}

/** Cada falta tem a tela que a resolve. */
async function orRedirect<Session>(
  nextPath: string,
  load: () => Promise<Session>
): Promise<Session> {
  try {
    return await load();
  } catch (error) {
    if (error instanceof IdentityError) {
      switch (error.code) {
        case "UNAUTHENTICATED":
          redirect(buildLoginRedirect(nextPath));
        case "SUSPENDED":
          redirect("/conta/suspensa");
        case "PROFILE_REQUIRED":
          redirect("/onboarding");
        case "FORBIDDEN":
          redirect("/feed");
      }
    }
    throw error;
  }
}

export function requireUserOrRedirect(
  nextPath: string,
  runtime?: RuntimeContext
): Promise<AuthSessionContext> {
  return orRedirect(nextPath, () => getServerSessionContext({ runtime }));
}

export function requireMemberOrRedirect(
  nextPath: string,
  runtime?: RuntimeContext
): Promise<AuthSessionContext> {
  return orRedirect(nextPath, () => requireServerMember({ runtime }));
}

/** Telas do clube: ninguem circula sem nome e arroba. */
export function requireCardholderOrRedirect(
  nextPath: string,
  runtime?: RuntimeContext
): Promise<AuthSessionContext & { profile: PublicProfile }> {
  return orRedirect(nextPath, () => requireServerCardholder({ runtime }));
}

export function requireAdminOrRedirect(
  nextPath: string,
  runtime?: RuntimeContext
): Promise<AuthSessionContext> {
  return orRedirect(nextPath, () => requireServerAdmin({ runtime }));
}
