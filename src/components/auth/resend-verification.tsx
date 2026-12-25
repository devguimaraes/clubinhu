"use client";

import { useState } from "react";
import { FormError } from "@/components/auth/form-error";
import { usePendingEmail } from "@/components/auth/pending-email";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";

export function ResendVerification() {
  const email = usePendingEmail();
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">(
    "idle"
  );

  if (!email) {
    return null;
  }

  async function resend(address: string) {
    setStatus("sending");
    try {
      const { error } = await authClient.sendVerificationEmail({
        email: address,
        callbackURL: "/onboarding",
      });
      setStatus(error ? "error" : "sent");
    } catch {
      setStatus("error");
    }
  }

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="lg"
        loading={status === "sending"}
        disabled={status === "sent"}
        onClick={() => resend(email)}
      >
        Mandar de novo
      </Button>
      <p role="status" className="text-center text-sm text-muted-foreground">
        {status === "sent" ? "Foi outro. Confere a caixa de entrada." : null}
      </p>
      <FormError
        message={
          status === "error" ? "O e-mail não saiu. Tente daqui a pouco." : null
        }
      />
    </>
  );
}
