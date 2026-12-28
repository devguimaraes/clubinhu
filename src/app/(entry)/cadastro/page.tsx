import type { Metadata } from "next";
import { cookies } from "next/headers";
import { EntryLink } from "@/components/auth/entry-link";
import { EntryHeading, EntryScreen } from "@/components/auth/entry-screen";
import { InviteCodeForm } from "@/components/auth/invite-code-form";
import { SignupForm } from "@/components/auth/signup-form";
import { INVITE_COOKIE_NAME } from "@/lib/auth";
import {
  getRuntimeAccessMode,
  getRuntimeContext,
  getRuntimeSignInMethods,
} from "@/lib/runtime";
import { validatePublicInvitation } from "@/modules/identity";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Cadastro",
};

export default async function SignupPage() {
  const [accessMode, methods, cookieStore] = await Promise.all([
    getRuntimeAccessMode(),
    getRuntimeSignInMethods(),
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
        methods={methods}
        invitationCode={hasValidInviteCookie ? inviteCookieCode : undefined}
      />
    );
  }

  return (
    <EntryScreen>
      <EntryHeading title="Entre com o seu convite" back={{ href: "/" }} />
      <InviteCodeForm />
      <EntryLink question="Ainda não tem convite?" href="/#lista">
        Pedir convite
      </EntryLink>
      <EntryLink question="Já tem conta?" href="/entrar">
        Entrar
      </EntryLink>
    </EntryScreen>
  );
}
