import type { LiveStatus } from "@/db/constants";
import { resolveAvatarUrls } from "@/lib/presentation";
import { dayKey } from "@/lib/relative-time";
import type { RuntimeContext } from "@/lib/runtime";
import type { LiveView } from "@/modules/lives";

const TIME_ZONE = "America/Sao_Paulo";
const DAY_MS = 24 * 60 * 60 * 1000;

/** "20h" ou "19h30". */
function formatHour(date: Date): string {
  const [hour, minute] = new Intl.DateTimeFormat("pt-BR", {
    timeZone: TIME_ZONE,
    hour: "numeric",
    minute: "2-digit",
    hourCycle: "h23",
  })
    .format(date)
    .split(":");
  return `${Number(hour)}h${minute === "00" ? "" : minute}`;
}

export function formatLiveDate(date: Date): string {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: TIME_ZONE,
    day: "numeric",
    month: "long",
    ...(dayKey(date).slice(0, 4) === dayKey(new Date()).slice(0, 4)
      ? {}
      : { year: "numeric" }),
  }).format(date);
}

/** "Hoje", "Amanhã" ou "12 de janeiro". */
export function formatLiveDay(date: Date, now: Date = new Date()): string {
  const day = dayKey(date);
  if (day === dayKey(now)) {
    return "Hoje";
  }
  return day === dayKey(new Date(now.getTime() + DAY_MS))
    ? "Amanhã"
    : formatLiveDate(date);
}

/** O mesmo dia no meio da frase: "hoje", "amanhã" ou "em 12 de janeiro". */
export function formatLiveDayInline(date: Date, now?: Date): string {
  const label = formatLiveDay(date, now);
  return /^\d/.test(label) ? `em ${label}` : label.toLowerCase();
}

/** "Hoje, 20h", "Amanhã, 19h30" ou "12 de janeiro, 20h". */
export function formatLiveWhen(startsAt: Date, now?: Date): string {
  return `${formatLiveDay(startsAt, now)}, ${formatHour(startsAt)}`;
}

/** A mesma data no meio da frase: "hoje, 20h". */
export function formatLiveWhenInline(startsAt: Date, now?: Date): string {
  return formatLiveWhen(startsAt, now).replace(/^[HA]/, (letter) =>
    letter.toLowerCase()
  );
}

/** Passou da hora e a sala ainda nao abriu. */
export function isLiveLate(
  live: Pick<LiveView, "status" | "startsAt">,
  now: Date = new Date()
): boolean {
  return live.status === "scheduled" && live.startsAt <= now;
}

export interface LiveSummary {
  id: string;
  title: string;
  guestName: string;
  guestRole: string | null;
  photoUrl: string | null;
  status: LiveStatus;
  /** Ja formatado no fuso de Sao Paulo, para o meio da frase. */
  when: string;
  isLate: boolean;
}

export async function toLiveSummaries(
  runtime: Pick<RuntimeContext, "db" | "mediaStorage">,
  lives: readonly LiveView[]
): Promise<LiveSummary[]> {
  const photos = await resolveAvatarUrls(
    runtime,
    lives.map((live) => live.guestPhotoMediaId)
  );
  return lives.map((live) => ({
    id: live.id,
    title: live.title,
    guestName: live.guestName,
    guestRole: live.guestRole,
    photoUrl: live.guestPhotoMediaId
      ? (photos.get(live.guestPhotoMediaId) ?? null)
      : null,
    status: live.status,
    when: formatLiveWhenInline(live.startsAt),
    isLate: isLiveLate(live),
  }));
}
