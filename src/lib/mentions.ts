/** Quantas pessoas um texto pode avisar de uma vez. */
export const MAX_MENTIONS = 10;

/** `written` e o @ como esta no texto; `handle` e o @ atual da pessoa. */
export interface MentionRef {
  written: string;
  handle: string;
}

export type MentionSegment =
  | { kind: "text"; text: string }
  | { kind: "mention"; text: string; handle: string };

// Sem lookbehind: um Safari antigo nem carregaria a pagina.
const mentionPattern = () =>
  /(^|[^\p{L}\p{N}_@./-])@([a-z0-9][a-z0-9_-]{1,28}[a-z0-9])(?![\p{L}\p{N}])/giu;

function findMentions(text: string): { start: number; written: string }[] {
  return Array.from(text.matchAll(mentionPattern()), (match) => ({
    start: match.index + (match[1]?.length ?? 0),
    written: (match[2] ?? "").toLowerCase(),
  }));
}

export function extractHandles(text: string): string[] {
  return Array.from(
    new Set(findMentions(text).map((mention) => mention.written))
  ).slice(0, MAX_MENTIONS);
}

/** So vira link quem existe: um @ qualquer continua texto. */
export function splitMentions(
  text: string,
  refs: readonly MentionRef[]
): MentionSegment[] {
  const handleOf = new Map(refs.map((ref) => [ref.written, ref.handle]));
  const segments: MentionSegment[] = [];
  let cursor = 0;
  for (const { start, written } of findMentions(text)) {
    const handle = handleOf.get(written);
    if (!handle) {
      continue;
    }
    if (start > cursor) {
      segments.push({ kind: "text", text: text.slice(cursor, start) });
    }
    cursor = start + written.length + 1;
    segments.push({
      kind: "mention",
      text: text.slice(start, cursor),
      handle,
    });
  }
  if (cursor < text.length) {
    segments.push({ kind: "text", text: text.slice(cursor) });
  }
  return segments;
}

/** O @ que esta sendo digitado logo antes do cursor. */
export function activeMention(
  text: string,
  caret: number
): { start: number; query: string } | null {
  const match = /(?:^|[^\p{L}\p{N}_@./-])@([\p{L}\p{N}_-]{1,30})$/u.exec(
    text.slice(0, caret)
  );
  const query = match?.[1];
  return query ? { start: caret - query.length - 1, query } : null;
}
