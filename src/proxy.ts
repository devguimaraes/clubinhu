import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";

const PROTECTED_PREFIXES = [
  "/onboarding",
  "/feed",
  "/posts",
  "/membros",
  "/busca",
  "/lives",
  "/conta",
  "/admin",
] as const;

function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

// Checagem leve e sincrona apenas de presenca de cookie para UX/redirect.
// Nunca e fronteira de seguranca: cada rota protegida chama requireUser/requireMember/requireAdmin.
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (!isProtectedPath(pathname)) {
    return NextResponse.next();
  }

  const sessionCookie = getSessionCookie(request);
  if (!sessionCookie) {
    const loginUrl = new URL("/entrar", request.url);
    const nextPath = `${pathname}${search}`;
    if (nextPath.startsWith("/") && !nextPath.startsWith("//")) {
      loginUrl.searchParams.set("next", nextPath);
    }
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/onboarding/:path*",
    "/feed/:path*",
    "/posts/:path*",
    "/membros/:path*",
    "/busca/:path*",
    "/lives/:path*",
    "/conta/:path*",
    "/admin/:path*",
  ],
};
