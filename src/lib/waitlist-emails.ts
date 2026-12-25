import { BRAND_NAME } from "@/components/brand/logo";
import type { EmailMessage } from "@/lib/seams/email-sender";
import { escapeHtml } from "@/modules/moderation/html";

interface Recipient {
  name: string;
  email: string;
}

function compose(
  to: Recipient,
  subject: string,
  paragraphs: readonly string[],
  link: { label: string; url: string },
  footer?: { label: string; url: string }
): EmailMessage {
  const body = [`Olá, ${to.name}.`, ...paragraphs];
  return {
    to: to.email,
    subject,
    html: [
      ...body.map((text) => `<p>${escapeHtml(text)}</p>`),
      `<p><a href="${escapeHtml(link.url)}">${escapeHtml(link.label)}</a></p>`,
      footer
        ? `<p><a href="${escapeHtml(footer.url)}">${escapeHtml(footer.label)}</a></p>`
        : "",
    ].join(""),
    text: [
      ...body,
      `${link.label}: ${link.url}`,
      ...(footer ? [`${footer.label}: ${footer.url}`] : []),
    ].join("\n\n"),
  };
}

export function leaveWaitlistUrl(origin: string, entryId: string): string {
  return `${origin}/lista/sair?id=${encodeURIComponent(entryId)}`;
}

export function waitlistJoinedEmail(
  to: Recipient,
  origin: string,
  entryId: string
): EmailMessage {
  return compose(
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
  to: Recipient,
  origin: string,
  entryId: string,
  code: string,
  expiresAt: Date
): EmailMessage {
  const until = new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "long",
    timeZone: "America/Sao_Paulo",
  }).format(expiresAt);
  return compose(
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
