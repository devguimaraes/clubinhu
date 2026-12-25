import type { Metadata } from "next";
import Link from "@/components/link";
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

function getInvalidStateCopy(status: PublicInvitationValidation["status"]) {
  switch (status) {
    case "expired":
      return {
        title: "Convite expirado",
        description:
          "O prazo de validade deste convite terminou. Solicite um novo link a um administrador.",
      };
    case "exhausted":
      return {
        title: "Convite esgotado",
        description:
          "Todas as vagas deste convite já foram utilizadas. Solicite um novo link a um administrador.",
      };
    case "revoked":
      return {
        title: "Convite revogado",
        description:
          "Este link não está mais ativo. Caso ache que houve engano, fale com quem enviou o convite.",
      };
    default:
      return {
        title: "Convite inválido",
        description:
          "Não encontramos um convite ativo para este link. Confira se o endereço foi copiado por completo.",
      };
  }
}

export default async function InvitationPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const normalizedCode = code.trim().toUpperCase();

  let validation: PublicInvitationValidation = {
    valid: false,
    status: "not_found",
  };
  let googleEnabled = false;

  try {
    const runtime = await getRuntimeContext();
    googleEnabled = runtime.hasGoogleAuth;
    validation = await validatePublicInvitation(runtime.db, normalizedCode);
  } catch {
    validation = { valid: false, status: "not_found" };
  }

  if (!validation.valid) {
    const copy = getInvalidStateCopy(validation.status);
    return (
      <EntryScreen mood="doubtful">
        <EntryHeading title={copy.title} text={copy.description} />
        <Button size="lg" asChild>
          <Link href="/#lista">Entrar na lista de espera</Link>
        </Button>
        <Button variant="outline" size="lg" asChild>
          <Link href="/entrar">Já tenho conta</Link>
        </Button>
      </EntryScreen>
    );
  }

  return (
    <EntryScreen tone="full">
      <EntryIntro
        title="Tem convite pra você."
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
      <InviteActions code={normalizedCode} googleEnabled={googleEnabled} />
    </EntryScreen>
  );
}
