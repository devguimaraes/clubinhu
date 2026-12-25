import type { LiveStatus } from "@/db/constants";
import { resolveAvatarUrls } from "@/lib/presentation";
import type { RuntimeContext } from "@/lib/runtime";
import type { LiveView } from "@/modules/lives";

const TIME_ZONE = "America/Sao_Paulo";
const DAY_MS = 24 * 60 * 60 * 1000;

const dayKey = (date: Date) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(date);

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

/** "Hoje, 20h", "Amanhã, 19h30" ou "12 de janeiro, 20h". */
export function formatLiveWhen(startsAt: Date, now: Date = new Date()): string {
  const day = dayKey(startsAt);
  const label =
    day === dayKey(now)
      ? "Hoje"
      : day === dayKey(new Date(now.getTime() + DAY_MS))
        ? "Amanhã"
        : formatLiveDate(startsAt);
  return `${label}, ${formatHour(startsAt)}`;
}

export interface LiveSummary {
  id: string;
  title: string;
  guestName: string;
  guestRole: string | null;
  photoUrl: string | null;
  status: LiveStatus;
  /** Ja formatado no fuso de Sao Paulo. */
  when: string;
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
    when: formatLiveWhen(live.startsAt),
  }));
}
