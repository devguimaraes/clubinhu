import type { Metadata } from "next";
import Link from "@/components/link";
import { cookies } from "next/headers";
import { EntryHeading, EntryScreen } from "@/components/auth/entry-screen";
import { SignupForm } from "@/components/auth/signup-form";
import { Button } from "@/components/ui/button";
import { INVITE_COOKIE_NAME } from "@/lib/auth";
import {
  getRuntimeAccessMode,
  getRuntimeContext,
  getRuntimeGoogleAuthEnabled,
} from "@/lib/runtime";
import { validatePublicInvitation } from "@/modules/identity";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Cadastro",
};

export default async function SignupPage() {
  const [accessMode, googleEnabled, cookieStore] = await Promise.all([
    getRuntimeAccessMode(),
    getRuntimeGoogleAuthEnabled(),
    cookies(),
  ]);

  const inviteCookieCode = cookieStore.get(INVITE_COOKIE_NAME)?.value?.trim();
  let hasValidInviteCookie = false;

  if (accessMode === "invite_only" && inviteCookieCode) {
    try {
      const runtime = await getRuntimeContext();
      const validation = await validatePublicInvitation(
        runtime.db,
        inviteCookieCode
      );
      hasValidInviteCookie = validation.valid;
    } catch {
      hasValidInviteCookie = false;
    }
  }

  if (accessMode === "open" || hasValidInviteCookie) {
    return (
      <SignupForm
        googleEnabled={googleEnabled}
        invitationCode={hasValidInviteCookie ? inviteCookieCode : undefined}
      />
    );
  }

  return (
    <EntryScreen>
      <EntryHeading
        title="Beta fechado por convite"
        text="Recebeu um link? É só abrir ele direto. Ainda não recebeu? Tem uma lista de espera."
        back={{ href: "/" }}
      />
      <Button size="lg" asChild>
        <Link href="/#lista">Entrar na lista de espera</Link>
      </Button>
      <Button variant="outline" size="lg" asChild>
        <Link href="/entrar">Já tenho conta</Link>
      </Button>
    </EntryScreen>
  );
}
