"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { EmailField } from "@/components/auth/email-field";
import { EntryLink } from "@/components/auth/entry-link";
import { EntryHeading, EntryScreen } from "@/components/auth/entry-screen";
import { FormError } from "@/components/auth/form-error";
import { GoogleButton, OrWithEmail } from "@/components/auth/google-button";
import { PasswordField, usePasswordMood } from "@/components/auth/password-field";
import { rememberEmail } from "@/components/auth/remembered-email";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { LOGIN_NOTICES, type LoginNotice } from "@/lib/login-notice";
import type { SignInMethods } from "@/lib/runtime";

export interface LoginFormProps {
  nextPath: string;
  methods: SignInMethods;
  isInviteOnly: boolean;
  notice?: LoginNotice;
}

export function LoginForm({
  nextPath,
  methods,
  isInviteOnly,
  notice,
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
            "Muitas tentativas seguidas. Espere uns minutos e tente de novo."
          );
          return;
        }
        if (error.code === "EMAIL_NOT_VERIFIED" || error.status === 403) {
          rememberEmail("pending", email.trim());
          router.push("/verificar-email");
          return;
        }
        setErrorMessage(
          error.code === "INVALID_EMAIL_OR_PASSWORD" || error.status === 401
            ? "E-mail ou senha incorretos."
            : "Não foi possível entrar agora. Tente de novo em instantes."
        );
        return;
      }
      router.push(nextPath);
      router.refresh();
    } catch {
      setErrorMessage("Falha de conexão. Tente de novo em instantes.");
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
        text={notice ? <p role="status">{LOGIN_NOTICES[notice]}</p> : undefined}
        back={{ href: "/" }}
      />
      <FormError message={errorMessage} />

      {methods.google ? (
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
        <EmailField id="login-email" value={email} onChange={setEmail} />
        <PasswordField
          id="login-password"
          value={password}
          onChange={setPassword}
          state={passwordState}
          forgot={
            methods.email
              ? {
                  href: "/esqueci-senha",
                  onClick: () => rememberEmail("login", email.trim()),
                }
              : undefined
          }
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

      <EntryLink
        question="Ainda não tem conta?"
        href={isInviteOnly ? "/#lista" : "/cadastro"}
      >
        {isInviteOnly ? "Pedir convite" : "Criar conta"}
      </EntryLink>
    </EntryScreen>
  );
}
