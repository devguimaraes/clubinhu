import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/login-form";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  getOptionalServerSession,
  getRuntimeAccessMode,
  getRuntimeGoogleAuthEnabled,
} from "@/lib/runtime";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Entrar",
};

const SAFE_NEXT_BASE = "http://clubinhu.invalid";

function sanitizeNextPath(raw: string | string[] | undefined): string {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (!value) {
    return "/feed";
  }
  if (
    !value.startsWith("/") ||
    value.startsWith("//") ||
    value.includes("\\") ||
    /[\u0000-\u001f\u007f]/.test(value)
  ) {
    return "/feed";
  }
  try {
    const parsed = new URL(value, SAFE_NEXT_BASE);
    if (
      parsed.origin !== SAFE_NEXT_BASE ||
      parsed.protocol !== "http:" ||
      !parsed.pathname.startsWith("/") ||
      parsed.pathname.startsWith("//")
    ) {
      return "/feed";
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return "/feed";
  }
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [params, accessMode, googleEnabled] = await Promise.all([
    searchParams,
    getRuntimeAccessMode(),
    getRuntimeGoogleAuthEnabled(),
  ]);
  const nextPath = sanitizeNextPath(params.next);

  try {
    const existingSession = await getOptionalServerSession();
    if (existingSession) {
      redirect(
        existingSession.suspensionReason ? "/conta/suspensa" : nextPath
      );
    }
  } catch {
    // Caso bindings de auth ainda nao estejam completos em preview minimo, mantem formulario visivel.
  }

  return (
    <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center">
      <Card className="shadow-none">
        <CardHeader className="space-y-1.5">
          <CardTitle className="text-xl tracking-tight">
            Entrar no Grupinho
          </CardTitle>
          <CardDescription>
            Use sua conta para acessar a timeline e o diretório de membros.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <LoginForm
            nextPath={nextPath}
            googleEnabled={googleEnabled}
            isInviteOnly={accessMode === "invite_only"}
          />
        </CardContent>
      </Card>
    </div>
  );
}
