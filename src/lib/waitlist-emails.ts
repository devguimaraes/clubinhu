import { BRAND_NAME } from "@/components/brand/logo";
import { composeEmail, type EmailRecipient } from "@/lib/compose-email";
import type { EmailMessage } from "@/lib/seams/email-sender";

export function leaveWaitlistPath(entryId: string): string {
  return `/lista/sair?id=${encodeURIComponent(entryId)}`;
}

export function leaveWaitlistUrl(origin: string, entryId: string): string {
  return origin + leaveWaitlistPath(entryId);
}

export function waitlistJoinedEmail(
  to: EmailRecipient,
  origin: string,
  entryId: string
): EmailMessage {
  return composeEmail(
    to,
    `Você está na lista do Grupinho`,
    [
      "Anotamos o seu nome. Quando chegar a sua vez, o convite vem por aqui.",
      "Não foi você? Saia da lista no link abaixo e o seu e-mail é apagado.",
    ],
    { label: "Sair da lista", url: leaveWaitlistUrl(origin, entryId) }
  );
}

export function waitlistInviteEmail(
  to: EmailRecipient,
  origin: string,
  entryId: string,
  code: string,
  expiresAt: Date
): EmailMessage {
  const until = new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "long",
    timeZone: "America/Sao_Paulo",
  }).format(expiresAt);
  return composeEmail(
    to,
    `Seu convite para ${BRAND_NAME}`,
    [`Chegou a sua vez. O convite vale para uma pessoa, até ${until}.`],
    { label: "Abrir meu convite", url: `${origin}/convite/${code}` },
    {
      label: "Não quero mais, apague meus dados da lista",
      url: leaveWaitlistUrl(origin, entryId),
    }
  );
}
