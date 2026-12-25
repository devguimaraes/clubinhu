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

export interface LoginFormProps {
  nextPath: string;
  googleEnabled: boolean;
  isInviteOnly: boolean;
}

export function LoginForm({
  nextPath,
  googleEnabled,
  isInviteOnly,
}: LoginFormProps) {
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

    try {
      const { error } = await authClient.signIn.email({
        email: email.trim(),
        password,
        callbackURL: nextPath,
      });
      if (error) {
        if (error.status === 429) {
          setErrorMessage(
            "Muitas tentativas seguidas. Espera uns minutos e tenta de novo."
          );
          return;
        }
        if (error.code === "EMAIL_NOT_VERIFIED" || error.status === 403) {
          rememberPendingEmail(email.trim());
          router.push("/verificar-email");
          return;
        }
        setErrorMessage(
          error.code === "INVALID_EMAIL_OR_PASSWORD" || error.status === 401
            ? "E-mail ou senha incorretos."
            : "Não foi possível entrar agora. Tente novamente em instantes."
        );
        return;
      }
      router.push(nextPath);
      router.refresh();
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
        callbackURL: nextPath,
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
    <EntryScreen mood={passwordState.mood} stamped>
      <EntryHeading
        title="Entrar no Grupinho"
        text="Mostra a carteirinha na entrada."
        back={{ href: "/" }}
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
          <Label htmlFor="login-email">E-mail</Label>
          <Input
            id="login-email"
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
          id="login-password"
          value={password}
          onChange={setPassword}
          state={passwordState}
        />
        <Button
          type="submit"
          size="lg"
          className="w-full"
          loading={pending === "email"}
          disabled={pending !== null}
        >
          Entrar
        </Button>
      </form>

      <p className="text-center text-sm text-muted-foreground">
        Ainda não tem conta?{" "}
        <Link
          href={isInviteOnly ? "/#lista" : "/cadastro"}
          className="inline-flex min-h-11 items-center font-semibold text-foreground underline underline-offset-4"
        >
          {isInviteOnly ? "Pedir um convite" : "Criar conta"}
        </Link>
      </p>
    </EntryScreen>
  );
}
