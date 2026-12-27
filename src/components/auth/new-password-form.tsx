"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { EntryHeading, EntryScreen } from "@/components/auth/entry-screen";
import { FormError } from "@/components/auth/form-error";
import { PasswordField, usePasswordMood } from "@/components/auth/password-field";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";

export function NewPasswordForm({ token }: { token: string }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const passwordState = usePasswordMood();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setPending(true);
    try {
      const result = await authClient.resetPassword({
        newPassword: password,
        token,
      });
      if (!result.error) {
        router.replace("/entrar?aviso=senha");
        return;
      }
      if (result.error.code === "INVALID_TOKEN") {
        router.replace("/nova-senha");
        return;
      }
      setError(
        result.error.status === 429
          ? "Muitas tentativas seguidas. Espere uns minutos e tente de novo."
          : "Não foi possível trocar a senha agora. Tente de novo em instantes."
      );
    } catch {
      setError("Falha de conexão. Tente de novo em instantes.");
    }
    setPending(false);
  }

  return (
    <EntryScreen mood={passwordState.mood}>
      <EntryHeading title="Crie uma senha nova" />
      <FormError message={error} />
      <form onSubmit={handleSubmit} className="space-y-4">
        <PasswordField
          id="new-password"
          value={password}
          onChange={setPassword}
          state={passwordState}
          isNew
        />
        <Button
          type="submit"
          size="lg"
          className="w-full"
          loading={pending}
          disabled={password.length < 8}
        >
          Salvar senha
        </Button>
      </form>
    </EntryScreen>
  );
}
