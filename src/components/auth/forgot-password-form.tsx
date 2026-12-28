"use client";

import { type FormEvent, useState } from "react";
import { EmailField } from "@/components/auth/email-field";
import { EntryLink } from "@/components/auth/entry-link";
import { EntryHeading, EntryScreen } from "@/components/auth/entry-screen";
import { FormError } from "@/components/auth/form-error";
import { useRememberedEmail } from "@/components/auth/remembered-email";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";

export function ForgotPasswordForm() {
  const typedAtLogin = useRememberedEmail("login");
  const [draft, setDraft] = useState<string | null>(null);
  const email = draft ?? typedAtLogin ?? "";
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setPending(true);
    const address = email.trim();
    try {
      const result = await authClient.requestPasswordReset({
        email: address,
        redirectTo: "/nova-senha",
      });
      if (result.error) {
        setError(
          result.error.status === 429
            ? "Muitos pedidos seguidos. Espere uma hora e tente de novo."
            : "Não foi possível mandar o link agora. Tente de novo em instantes."
        );
        return;
      }
      setSentTo(address);
    } catch {
      setError("Falha de conexão. Tente de novo em instantes.");
    } finally {
      setPending(false);
    }
  }

  if (sentTo) {
    return (
      <EntryScreen>
        <EntryHeading
          title="Olhe o seu e-mail"
          text={
            <p role="status">
              Se <strong className="break-all text-foreground">{sentTo}</strong>{" "}
              tem conta no Grupinho, o link para criar a senha nova chega em
              alguns minutos. Confira também o spam.
            </p>
          }
        />
        <Button
          type="button"
          variant="outline"
          size="lg"
          onClick={() => setSentTo(null)}
        >
          Usar outro e-mail
        </Button>
        <EntryLink href="/entrar">Voltar para o login</EntryLink>
      </EntryScreen>
    );
  }

  return (
    <EntryScreen mood="doubtful">
      <EntryHeading
        title="Esqueci a senha"
        text="Digite o e-mail da sua conta para receber um link e criar uma senha nova."
        back={{ href: "/entrar" }}
      />
      <FormError message={error} />
      <form onSubmit={handleSubmit} className="space-y-4">
        <EmailField id="forgot-email" value={email} onChange={setDraft} />
        <Button type="submit" size="lg" className="w-full" loading={pending}>
          Mandar link
        </Button>
      </form>
    </EntryScreen>
  );
}
