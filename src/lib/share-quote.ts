export const SHARE_QUOTE_MAX = 180;

/** Texto do Post pronto para o card: uma linha so, sem endereco comprido. */
export function shareQuote(body: string, max = SHARE_QUOTE_MAX): string {
  const text = body
    .replaceAll(/https?:\/\/\S+/g, (raw) =>
      URL.canParse(raw) ? new URL(raw).hostname.replace(/^www\./, "") : raw
    )
    .replaceAll(/\s+/g, " ")
    .trim();
  // Conta caracteres visiveis, para nao partir um emoji no meio.
  const chars = Array.from(text);
  if (chars.length <= max) {
    return text;
  }
  const cut = chars.slice(0, max - 1).join("");
  const lastSpace = cut.lastIndexOf(" ");
  const base = lastSpace > cut.length * 0.6 ? cut.slice(0, lastSpace) : cut;
  return `${base.replace(/[\s.,;:!?-]+$/, "")}…`;
}
