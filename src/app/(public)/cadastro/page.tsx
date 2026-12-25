import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { Lock } from "lucide-react";
import { SignupForm } from "@/components/auth/signup-form";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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

  const canRegister = accessMode === "open" || hasValidInviteCookie;

  return (
    <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center">
      <Card className="shadow-none">
        <CardHeader className="space-y-1.5">
          <CardTitle className="text-xl tracking-tight">
            {canRegister ? "Criar sua conta" : "Beta fechado por convite"}
          </CardTitle>
          <CardDescription>
            {canRegister
              ? "Preencha seus dados para começar no Grupinho."
              : "No momento, novos cadastros exigem um link de convite válido."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {canRegister ? (
            <SignupForm
              googleEnabled={googleEnabled}
              hasInviteCookie={hasValidInviteCookie}
            />
          ) : (
            <div className="space-y-4">
              <Alert variant="muted">
                <Lock aria-hidden="true" />
                <AlertTitle>Acesso restrito a convidados</AlertTitle>
                <AlertDescription>
                  Se você recebeu um link de convite de um administrador, abra
                  esse endereço diretamente para liberar o formulário de
                  cadastro.
                </AlertDescription>
              </Alert>
              <Button className="w-full" asChild>
                <Link href="/#lista">Entrar na lista de espera</Link>
              </Button>
              <Button variant="outline" className="w-full" asChild>
                <Link href="/entrar">Já tenho uma conta</Link>
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
