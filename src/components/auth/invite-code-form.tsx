"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState, useTransition } from "react";
import { FormError } from "@/components/auth/form-error";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { parseInvitationCode } from "@/lib/invite-code";

/** So leva ao convite: quem valida e a tela dele. */
export function InviteCodeForm() {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = parseInvitationCode(value);
    if (!code) {
      setError("Isso não parece um convite. Cole o link inteiro que você recebeu.");
      return;
    }
    setError(null);
    startTransition(() => router.push(`/convite/${code}`));
  }

  return (
    <>
      <FormError message={error} />
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="invite-code">Link ou código do convite</Label>
          <Input
            id="invite-code"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            className="h-12"
            value={value}
            onChange={(event) => setValue(event.target.value)}
            required
          />
        </div>
        <Button type="submit" size="lg" className="w-full" loading={pending}>
          Continuar
        </Button>
      </form>
    </>
  );
}
