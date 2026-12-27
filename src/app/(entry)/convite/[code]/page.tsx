import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import Link from "@/components/link";
import { EntryLink } from "@/components/auth/entry-link";
import {
  EntryHeading,
  EntryIntro,
  EntryScreen,
} from "@/components/auth/entry-screen";
import { InviteActions } from "@/components/auth/invite-actions";
import { Button } from "@/components/ui/button";
import { getRuntimeContext } from "@/lib/runtime";
import {
  type PublicInvitationValidation,
  validatePublicInvitation,
} from "@/modules/identity";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Convite",
};

function formatExpirationDate(date: Date): string {
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "America/Sao_Paulo",
  }).format(date);
}

const INVALID_STATE_COPY: Record<
  Exclude<PublicInvitationValidation["status"], "valid">,
  { title: string; description: string }
> = {
  expired: {
    title: "Este convite venceu",
    description: "Peça um link novo a quem convidou você.",
  },
  exhausted: {
    title: "Este convite já foi usado",
    description: "Peça um link novo a quem convidou você.",
  },
  revoked: {
    title: "Este convite foi cancelado",
    description: "Se foi engano, fale com quem convidou você.",
  },
  not_found: {
    title: "Convite não encontrado",
    description: "Confira se você copiou o link inteiro.",
  },
};

export default async function InvitationPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const normalizedCode = code.trim().toUpperCase();

  const runtime = await getRuntimeContext();
  const validation = await validatePublicInvitation(runtime.db, normalizedCode);

  if (validation.status !== "valid") {
    // Quem criou a conta neste navegador volta para onde parou.
    const pending = await runtime.auth.api.getPendingSignUp({
      headers: await headers(),
    });
    if (pending.email) {
      redirect("/verificar-email");
    }

    const copy = INVALID_STATE_COPY[validation.status];
    return (
      <EntryScreen mood="doubtful">
        <EntryHeading title={copy.title} text={copy.description} />
        <Button size="lg" asChild>
          <Link href="/#lista">Pedir convite</Link>
        </Button>
        <EntryLink question="Já tem conta?" href="/entrar">
          Entrar
        </EntryLink>
      </EntryScreen>
    );
  }

  return (
    <EntryScreen tone="full">
      <EntryIntro
        title="Tem convite para você."
        text={
          <>
            <p>
              Um lugar para trocar bastidor, repertório e trabalho com gente do
              meio.
            </p>
            {validation.expiresAt ? (
              <p className="text-base font-semibold">
                Vale até {formatExpirationDate(validation.expiresAt)}
              </p>
            ) : null}
          </>
        }
      />
      <InviteActions code={normalizedCode} methods={runtime.signInMethods} />
    </EntryScreen>
  );
}
