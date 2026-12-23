import { redirect } from "next/navigation";
import {
  getServerSessionContext,
  requireServerAdmin,
  requireServerMember,
  type RuntimeContext,
} from "@/lib/runtime";
import {
  type AuthSessionContext,
  IdentityError,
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

export async function requireUserOrRedirect(
  nextPath: string,
  runtime?: RuntimeContext
): Promise<AuthSessionContext> {
  try {
    return await getServerSessionContext({ runtime });
  } catch (error) {
    if (error instanceof IdentityError && error.code === "UNAUTHENTICATED") {
      redirect(buildLoginRedirect(nextPath));
    }
    throw error;
  }
}

export async function requireMemberOrRedirect(
  nextPath: string,
  runtime?: RuntimeContext
): Promise<AuthSessionContext> {
  try {
    return await requireServerMember({ runtime });
  } catch (error) {
    if (error instanceof IdentityError) {
      if (error.code === "UNAUTHENTICATED") {
        redirect(buildLoginRedirect(nextPath));
      }
      if (error.code === "SUSPENDED") {
        redirect("/conta/suspensa");
      }
    }
    throw error;
  }
}

export async function requireAdminOrRedirect(
  nextPath: string,
  runtime?: RuntimeContext
): Promise<AuthSessionContext> {
  try {
    return await requireServerAdmin({ runtime });
  } catch (error) {
    if (error instanceof IdentityError) {
      if (error.code === "UNAUTHENTICATED") {
        redirect(buildLoginRedirect(nextPath));
      }
      if (error.code === "SUSPENDED") {
        redirect("/conta/suspensa");
      }
      if (error.code === "FORBIDDEN") {
        redirect("/feed");
      }
    }
    throw error;
  }
}
