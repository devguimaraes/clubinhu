const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;
const TIME_ZONE = "America/Sao_Paulo";

/** O dia no fuso do clube, como "2026-12-31". */
export const dayKey = (date: Date) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(date);

/** Separador de uma conversa: "Hoje", "Ontem", "12 de dezembro". */
export function formatDay(iso: string, nowMs = Date.now()): string {
  const date = new Date(iso);
  const day = dayKey(date);
  const today = dayKey(new Date(nowMs));
  if (day === today) {
    return "Hoje";
  }
  if (day === dayKey(new Date(nowMs - DAY_MS))) {
    return "Ontem";
  }
  return new Intl.DateTimeFormat("pt-BR", {
    day: "numeric",
    month: "long",
    ...(day.slice(0, 4) === today.slice(0, 4) ? {} : { year: "numeric" }),
    timeZone: TIME_ZONE,
  }).format(date);
}

/** Hora de uma mensagem: "14:32". */
export function formatClock(iso: string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: TIME_ZONE,
  }).format(new Date(iso));
}

/** Tempo curto para listas: "agora", "12 min", "3 h", "2 d" ou a data. */
export function formatRelativeTime(iso: string, nowMs = Date.now()): string {
  const date = new Date(iso);
  const elapsed = nowMs - date.getTime();

  if (elapsed < MINUTE_MS) {
    return "agora";
  }
  if (elapsed < HOUR_MS) {
    return `${Math.floor(elapsed / MINUTE_MS)} min`;
  }
  if (elapsed < DAY_MS) {
    return `${Math.floor(elapsed / HOUR_MS)} h`;
  }
  if (elapsed < 7 * DAY_MS) {
    return `${Math.floor(elapsed / DAY_MS)} d`;
  }

  const year = new Intl.DateTimeFormat("pt-BR", {
    year: "numeric",
    timeZone: TIME_ZONE,
  });
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    ...(year.format(date) === year.format(nowMs) ? {} : { year: "numeric" }),
    timeZone: TIME_ZONE,
  }).format(date);
}

export function formatFullDateTime(iso: string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: TIME_ZONE,
  }).format(new Date(iso));
}
