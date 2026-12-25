"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { AlertCircle, Loader2 } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { authClient } from "@/lib/auth-client";

export interface SignupFormProps {
  googleEnabled: boolean;
  invitationCode?: string;
  hasInviteCookie?: boolean;
}

function mapSignupErrorMessage(
  code: string | undefined,
  status: number | undefined,
  serverMessage: string | undefined
): string {
  if (status === 403 || status === 409) {
    return (
      serverMessage ??
      "Este convite não está mais disponível. Peça um novo link ao administrador."
    );
  }
  if (status === 422 || code === "USER_ALREADY_EXISTS") {
    return "Não foi possível criar a conta com este e-mail. Tente entrar ou usar outro endereço.";
  }
  if (code === "PASSWORD_TOO_SHORT") {
    return "A senha precisa ter pelo menos 8 caracteres.";
  }
  return "Não foi possível criar sua conta agora. Tente novamente em instantes.";
}

async function claimInvitationCookie(code: string): Promise<string | null> {
  try {
    const response = await fetch("/api/invitations/claim", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code }),
    });

    if (response.ok) {
      return null;
    }

    const payload = (await response.json().catch(() => null)) as {
      status?: string;
    } | null;

    if (payload?.status === "expired") {
      return "Este convite expirou. Peça um novo link ao administrador.";
    }
    if (payload?.status === "exhausted") {
      return "Este convite já atingiu o limite de usos.";
    }
    if (payload?.status === "revoked") {
      return "Este convite foi revogado.";
    }
    return "Não foi possível validar este convite agora.";
  } catch {
    return "Falha de conexão ao validar o convite.";
  }
}

export function SignupForm({
  googleEnabled,
  invitationCode,
  hasInviteCookie = false,
}: SignupFormProps) {
  const router = useRouter();
  void hasInviteCookie;
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGooglePending, setIsGooglePending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      if (invitationCode) {
        const claimError = await claimInvitationCookie(invitationCode);
        if (claimError) {
          setErrorMessage(claimError);
          return;
        }
      }

      const result = await authClient.signUp.email({
        name: name.trim(),
        email: email.trim(),
        password,
        callbackURL: "/onboarding",
      });

      if (result.error) {
        setErrorMessage(
          mapSignupErrorMessage(
            result.error.code,
            result.error.status,
            result.error.message
          )
        );
        return;
      }

      router.push("/verificar-email");
    } catch {
      setErrorMessage("Falha de conexão. Tente novamente em instantes.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleGoogleSignup() {
    setErrorMessage(null);
    setIsGooglePending(true);

    try {
      if (invitationCode) {
        const claimError = await claimInvitationCookie(invitationCode);
        if (claimError) {
          setErrorMessage(claimError);
          setIsGooglePending(false);
          return;
        }
      }

      const result = await authClient.signIn.social({
        provider: "google",
        callbackURL: "/onboarding",
      });

      if (result?.error) {
        setErrorMessage(
          "Não foi possível continuar com Google. Verifique se o convite ainda está válido."
        );
        setIsGooglePending(false);
      }
    } catch {
      setErrorMessage(
        "Não foi possível conectar ao Google agora. Tente novamente."
      );
      setIsGooglePending(false);
    }
  }

  return (
    <div className="space-y-5">
      {errorMessage ? (
        <Alert variant="destructive">
          <AlertCircle aria-hidden="true" />
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      ) : null}

      {googleEnabled ? (
        <>
          <Button
            type="button"
            variant="outline"
            className="w-full"
            disabled={isSubmitting || isGooglePending}
            onClick={handleGoogleSignup}
          >
            {isGooglePending ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : (
              <Image src="/logos/google.svg" alt="" width={16} height={16} />
            )}
            Criar conta com Google
          </Button>
          <div className="relative flex items-center gap-3 text-xs text-muted-foreground">
            <Separator className="flex-1" />
            <span>ou com e-mail</span>
            <Separator className="flex-1" />
          </div>
        </>
      ) : null}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="signup-name">Nome completo</Label>
          <Input
            id="signup-name"
            name="name"
            type="text"
            autoComplete="name"
            placeholder="Seu nome"
            value={name}
            onChange={(event) => setName(event.target.value)}
            minLength={2}
            maxLength={100}
            required
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="signup-email">E-mail</Label>
          <Input
            id="signup-email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="voce@exemplo.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="signup-password">Senha</Label>
          <Input
            id="signup-password"
            name="password"
            type="password"
            autoComplete="new-password"
            placeholder="Pelo menos 8 caracteres"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            minLength={8}
            maxLength={128}
            required
          />
        </div>

        <Button
          type="submit"
          className="w-full"
          disabled={isSubmitting || isGooglePending}
        >
          {isSubmitting ? (
            <Loader2 className="animate-spin" aria-hidden="true" />
          ) : null}
          Criar conta
        </Button>
      </form>

      <p className="text-center text-sm text-muted-foreground">
        Já faz parte do Grupinho?{" "}
        <Link
          href="/entrar"
          className="font-medium text-foreground underline underline-offset-4 hover:text-primary"
        >
          Entrar
        </Link>
      </p>
    </div>
  );
}
