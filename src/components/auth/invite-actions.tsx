"use client";

import Link from "@/components/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  GHOST_BUTTON,
  INK_BUTTON,
  PAPER_BUTTON,
} from "@/components/auth/entry-screen";
import { FormError } from "@/components/auth/form-error";
import { GoogleButton } from "@/components/auth/google-button";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";

/** Guarda o convite em cookie; o cadastro le de la. */
async function claimInvitation(code: string): Promise<string | null> {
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
    switch (payload?.status) {
      case "expired":
        return "Este convite expirou. Peça um novo link ao administrador.";
      case "exhausted":
        return "Este convite já atingiu o limite de usos.";
      case "revoked":
        return "Este convite foi revogado.";
      default:
        return "Não foi possível validar este convite agora.";
    }
  } catch {
    return "Falha de conexão ao validar o convite.";
  }
}

export function InviteActions({
  code,
  googleEnabled,
}: {
  code: string;
  googleEnabled: boolean;
}) {
  const router = useRouter();
  const [pending, setPending] = useState<"google" | "email" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function start(method: "google" | "email") {
    setError(null);
    setPending(method);
    const claimError = await claimInvitation(code);
    if (claimError) {
      setError(claimError);
      setPending(null);
      return;
    }
    if (method === "email") {
      router.push("/cadastro");
      return;
    }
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
    setError("Não foi possível continuar com o Google agora. Tente de novo.");
    setPending(null);
  }

  return (
    <div className="space-y-2.5">
      <FormError message={error} />
      {googleEnabled ? (
        <GoogleButton
          className={PAPER_BUTTON}
          loading={pending === "google"}
          disabled={pending !== null}
          onClick={() => start("google")}
        />
      ) : null}
      <Button
        type="button"
        size="lg"
        className={INK_BUTTON}
        loading={pending === "email"}
        disabled={pending !== null}
        onClick={() => start("email")}
      >
        Criar conta com e-mail
      </Button>
      <Button variant="ghost" size="lg" className={GHOST_BUTTON} asChild>
        <Link href="/entrar">Já tenho conta</Link>
      </Button>
    </div>
  );
}
