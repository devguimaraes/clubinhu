"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { EmailField } from "@/components/auth/email-field";
import { EntryLink } from "@/components/auth/entry-link";
import { EntryHeading, EntryScreen } from "@/components/auth/entry-screen";
import { FormError } from "@/components/auth/form-error";
import { GoogleButton, OrWithEmail } from "@/components/auth/google-button";
import { PasswordField, usePasswordMood } from "@/components/auth/password-field";
import { rememberPendingEmail } from "@/components/auth/pending-email";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { EMAIL_CONFIRMED_PATH } from "@/lib/entry-paths";
import type { SignInMethods } from "@/lib/runtime";

export interface SignupFormProps {
  methods: SignInMethods;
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
      "Este convite não vale mais. Peça outro a quem convidou você."
    );
  }
  if (status === 422 || code === "USER_ALREADY_EXISTS") {
    return "Não foi possível criar a conta com este e-mail. Tente entrar ou usar outro endereço.";
  }
  if (status === 429) {
    return "Muitas tentativas seguidas. Espere uma hora e tente de novo.";
  }
  if (code === "PASSWORD_TOO_SHORT") {
    return "A senha precisa ter pelo menos 8 caracteres.";
  }
  return "Não foi possível criar a conta agora. Tente de novo em instantes.";
}

export function SignupForm({ methods, invitationCode }: SignupFormProps) {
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
        callbackURL: EMAIL_CONFIRMED_PATH,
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
        title="Crie a sua conta"
        step={1}
        back={{ href: invitationCode ? `/convite/${invitationCode}` : "/" }}
      />
      <FormError message={errorMessage} />

      {methods.google ? (
        <GoogleButton
          variant="outline"
          loading={pending === "google"}
          disabled={pending !== null}
          onClick={handleGoogle}
        />
      ) : null}
      {methods.google && methods.email ? <OrWithEmail /> : null}

      {methods.email ? (
        <form onSubmit={handleSubmit} className="space-y-4">
          <EmailField id="signup-email" value={email} onChange={setEmail} />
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
      ) : null}

      <EntryLink question="Já tem conta?" href="/entrar">
        Entrar
      </EntryLink>
    </EntryScreen>
  );
}
