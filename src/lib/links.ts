const LABEL_MAX = 30;

export type LinkSegment =
  | { kind: "text"; text: string }
  | { kind: "link"; text: string; href: string };

/** Pontuacao no fim e da frase. O ")" so fica se abriu dentro do endereco. */
function trimUrl(raw: string): string {
  let url = raw;
  while (
    /[.,;:!?\]”’'*]$/.test(url) ||
    (url.endsWith(")") && url.split(")").length > url.split("(").length)
  ) {
    url = url.slice(0, -1);
  }
  return url;
}

function findUrls(text: string): { start: number; raw: string }[] {
  return Array.from(
    text.matchAll(/https?:\/\/[^\s<>"{}|\\^`]+/gi),
    (match) => ({ start: match.index, raw: trimUrl(match[0]) })
  ).filter(({ raw }) => URL.canParse(raw));
}

export function extractFirstHttpUrl(text: string): string | null {
  return findUrls(text)[0]?.raw ?? null;
}

/** Comeca pelo dominio real, mesmo em `https://banco.com@outro.com`. */
function linkLabel(url: URL): string {
  const label = `${url.host.replace(/^www\./, "")}${url.pathname}${url.search}`;
  const clean = label.replace(/\/$/, "");
  return clean.length > LABEL_MAX ? `${clean.slice(0, LABEL_MAX - 1)}…` : clean;
}

export function splitLinks(text: string): LinkSegment[] {
  const segments: LinkSegment[] = [];
  let cursor = 0;
  for (const { start, raw } of findUrls(text)) {
    if (start > cursor) {
      segments.push({ kind: "text", text: text.slice(cursor, start) });
    }
    const url = new URL(raw);
    segments.push({ kind: "link", text: linkLabel(url), href: url.href });
    cursor = start + raw.length;
  }
  if (cursor < text.length) {
    segments.push({ kind: "text", text: text.slice(cursor) });
  }
  return segments;
}

export function hasLink(text: string): boolean {
  return findUrls(text).length > 0;
}

export function isSafeHttpUrl(raw: string | null | undefined): raw is string {
  if (!raw) {
    return false;
  }
  try {
    const parsed = new URL(raw);
    return (
      (parsed.protocol === "http:" || parsed.protocol === "https:") &&
      parsed.username === "" &&
      parsed.password === ""
    );
  } catch {
    return false;
  }
}
