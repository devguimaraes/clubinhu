/** Aceita o link inteiro ou so o codigo, do jeito que a pessoa copiou. */
export function parseInvitationCode(raw: string): string | null {
  const text = raw.trim();
  const fromLink = /\/convite\/([^/?#\s]+)/i.exec(text)?.[1];
  const code = (fromLink ?? text).replace(/[\s-]/g, "").toUpperCase();
  return /^[A-Z0-9]{6,64}$/.test(code) ? code : null;
}
