"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { EmailField } from "@/components/auth/email-field";
import { EntryLink } from "@/components/auth/entry-link";
import { EntryHeading } from "@/components/auth/entry-screen";
import { FormError } from "@/components/auth/form-error";
import {
  rememberEmail,
  useRememberedEmail,
} from "@/components/auth/remembered-email";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { EMAIL_CONFIRMED_PATH } from "@/lib/entry-paths";

const RATE_LIMITED = "Muitos pedidos seguidos. Espere uma hora e tente de novo.";
const NOT_SENT = "O e-mail não saiu. Tente de novo em alguns minutos.";

export function ConfirmEmail({
  knownEmail,
  linkExpired,
}: {
  /** So quando este navegador criou a conta; e o que permite corrigir. */
  knownEmail: string | null;
  linkExpired: boolean;
}) {
  const router = useRouter();
  const typedEmail = useRememberedEmail("pending");
  const [corrected, setCorrected] = useState<string | null>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const [status, setStatus] = useState<
    "idle" | "sending" | "sent" | "failed"
  >("idle");
  const [error, setError] = useState<string | null>(null);
  const email = corrected ?? knownEmail ?? typedEmail;
  const expired = linkExpired && status !== "sent";

  async function resend(address: string) {
    setError(null);
    setStatus("sending");
    try {
      const result = await authClient.sendVerificationEmail({
        email: address,
        callbackURL: EMAIL_CONFIRMED_PATH,
      });
      if (result.error) {
        setError(result.error.status === 429 ? RATE_LIMITED : NOT_SENT);
        setStatus("failed");
        return;
      }
      setStatus("sent");
    } catch {
      setError(NOT_SENT);
      setStatus("failed");
    }
  }

  async function correct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const address = (draft ?? "").trim();
    setError(null);
    setStatus("sending");
    try {
      const result = await authClient.pendingSignUp.changeEmail({
        email: address,
        callbackURL: EMAIL_CONFIRMED_PATH,
      });
      if (result.error) {
        if (result.error.status === 404) {
          // A conta ja foi confirmada ou nunca existiu: o cadastro sabe o que fazer.
          router.replace("/cadastro");
          return;
        }
        setError(result.error.status === 429 ? RATE_LIMITED : NOT_SENT);
        setStatus("idle");
        return;
      }
      // O endereco ja mudou na conta, mesmo quando o envio falha.
      rememberEmail("pending", address);
      setCorrected(address);
      setDraft(null);
      setError(result.data.sent ? null : NOT_SENT);
      setStatus(result.data.sent ? "sent" : "failed");
    } catch {
      setError(NOT_SENT);
      setStatus("idle");
    }
  }

  if (draft !== null) {
    return (
      <>
        <EntryHeading
          title="Corrija o e-mail"
          text="Digite o endereço certo para receber outro link. O seu convite continua valendo."
          step={1}
          back={{ onClick: () => setDraft(null) }}
        />
        <FormError message={error} />
        <form onSubmit={correct} className="space-y-4">
          <EmailField
            id="correct-email"
            value={draft}
            onChange={setDraft}
            autoFocus
          />
          <Button
            type="submit"
            size="lg"
            className="w-full"
            loading={status === "sending"}
          >
            Mandar link
          </Button>
        </form>
      </>
    );
  }

  return (
    <>
      <EntryHeading
        title={expired ? "Este link venceu" : "Confirme o seu e-mail"}
        text={
          email ? (
            <p role="status">
              {expired
                ? "Peça outro. Ele vai para "
                : status === "failed"
                  ? "O link vai para "
                  : status === "sent"
                    ? "Mandamos outro link para "
                    : "Mandamos um link para "}
              <strong className="break-all text-foreground">{email}</strong>.
              {expired || status === "failed"
                ? null
                : " Se não chegar em alguns minutos, olhe o spam."}
            </p>
          ) : expired ? (
            "Entre com o seu e-mail e a sua senha para pedir outro."
          ) : (
            "Abra o link que mandamos para você. Se não chegou, olhe o spam."
          )
        }
        step={1}
      />
      <FormError message={error} />
      {email ? (
        <Button
          type="button"
          variant={expired ? "default" : "outline"}
          size="lg"
          loading={status === "sending"}
          disabled={status === "sent"}
          onClick={() => resend(email)}
        >
          {status === "sent" ? "Link enviado" : "Mandar de novo"}
        </Button>
      ) : null}
      {corrected ?? knownEmail ? (
        <Button
          type="button"
          variant="outline"
          size="lg"
          onClick={() => {
            setError(null);
            setStatus("idle");
            setDraft(email ?? "");
          }}
        >
          Corrigir e-mail
        </Button>
      ) : null}
      <EntryLink
        question="Já confirmou ou já tem conta?"
        href="/entrar?next=/onboarding"
      >
        Entrar
      </EntryLink>
    </>
  );
}
