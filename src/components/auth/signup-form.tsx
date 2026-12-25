"use client";

import Link from "@/components/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { EntryHeading, EntryScreen } from "@/components/auth/entry-screen";
import { FormError } from "@/components/auth/form-error";
import { GoogleButton, OrWithEmail } from "@/components/auth/google-button";
import { PasswordField, usePasswordMood } from "@/components/auth/password-field";
import { rememberPendingEmail } from "@/components/auth/pending-email";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient } from "@/lib/auth-client";

export interface SignupFormProps {
  googleEnabled: boolean;
  /** Convite ja guardado em cookie. */
  invitationCode?: string;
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
  if (status === 429) {
    return "Muitas tentativas seguidas. Espera um pouco e tenta de novo.";
  }
  if (code === "PASSWORD_TOO_SHORT") {
    return "A senha precisa ter pelo menos 8 caracteres.";
  }
  return "Não foi possível criar sua conta agora. Tente novamente em instantes.";
}

export function SignupForm({ googleEnabled, invitationCode }: SignupFormProps) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [pending, setPending] = useState<"google" | "email" | null>(null);
  const passwordState = usePasswordMood();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setPending("email");
    const address = email.trim();

    try {
      const result = await authClient.signUp.email({
        // O nome de verdade vem na carteirinha.
        name: address.split("@")[0] || address,
        email: address,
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
      rememberPendingEmail(address);
      router.push("/verificar-email");
    } catch {
      setErrorMessage("Falha de conexão. Tente novamente em instantes.");
    } finally {
      setPending(null);
    }
  }

  async function handleGoogle() {
    setErrorMessage(null);
    setPending("google");
    try {
      const result = await authClient.signIn.social({
        provider: "google",
        callbackURL: "/onboarding",
      });
      if (!result?.error) {
        return;
      }
    } catch {
      // Cai no mesmo aviso abaixo.
    }
    setErrorMessage(
      "Não foi possível continuar com o Google agora. Tente de novo."
    );
    setPending(null);
  }

  return (
    <EntryScreen mood={passwordState.mood}>
      <EntryHeading
        title="Sua conta"
        text="Só o básico. O resto vai na carteirinha."
        step={1}
        back={{ href: invitationCode ? `/convite/${invitationCode}` : "/" }}
      />
      <FormError message={errorMessage} />

      {googleEnabled ? (
        <>
          <GoogleButton
            variant="outline"
            loading={pending === "google"}
            disabled={pending !== null}
            onClick={handleGoogle}
          />
          <OrWithEmail />
        </>
      ) : null}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="signup-email">E-mail</Label>
          <Input
            id="signup-email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="voce@exemplo.com"
            className="h-12"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </div>
        <PasswordField
          id="signup-password"
          value={password}
          onChange={setPassword}
          state={passwordState}
          isNew
        />
        <Button
          type="submit"
          size="lg"
          className="w-full"
          loading={pending === "email"}
          disabled={!email.trim() || password.length < 8 || pending !== null}
        >
          Criar conta
        </Button>
      </form>

      <p className="text-center text-sm text-muted-foreground">
        Já faz parte do Grupinho?{" "}
        <Link
          href="/entrar"
          className="inline-flex min-h-11 items-center font-semibold text-foreground underline underline-offset-4"
        >
          Entrar
        </Link>
      </p>
    </EntryScreen>
  );
}
