import type { EmailMessage } from "@/lib/seams/email-sender";
import { escapeHtml } from "@/modules/moderation/html";

export interface EmailRecipient {
  name?: string;
  email: string;
}

export function composeEmail(
  to: EmailRecipient,
  subject: string,
  paragraphs: readonly string[],
  link: { label: string; url: string },
  footer?: { label: string; url: string }
): EmailMessage {
  const body = [to.name ? `Olá, ${to.name}.` : "Olá.", ...paragraphs];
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
