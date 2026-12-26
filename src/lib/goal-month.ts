import { dayKey } from "./relative-time";

/** O mes tem quatro semanas: a ultima vai do dia 22 ate o fim. */
export const GOAL_WEEKS = [1, 2, 3, 4] as const;
const LAST_WEEK = GOAL_WEEKS.length;
const DAY_MS = 24 * 60 * 60 * 1000;
/** Lembrete no quinto dia da semana, as 9h. */
const REMINDER_MS = 4 * DAY_MS + 9 * 60 * 60 * 1000;

/** O mes no fuso do clube, como "2027-01". */
export const goalMonth = (date: Date) => dayKey(date).slice(0, 7);

/** A semana do mes, de 1 a 4. */
export function goalWeek(date: Date): number {
  return Math.min(LAST_WEEK, Math.ceil(Number(dayKey(date).slice(8)) / 7));
}

export function shiftMonth(month: string, by: number): string {
  const date = new Date(`${month}-01T00:00:00Z`);
  date.setUTCMonth(date.getUTCMonth() + by);
  return date.toISOString().slice(0, 7);
}

/** Na ultima semana, ja da para combinar o mes seguinte. */
export function openGoalMonths(now: Date): string[] {
  const current = goalMonth(now);
  return goalWeek(now) === LAST_WEEK
    ? [current, shiftMonth(current, 1)]
    : [current];
}

/** O Brasil nao tem mais horario de verao: Sao Paulo e sempre UTC-3. */
function weekStartMs(month: string, week: number): number {
  const day = String((week - 1) * 7 + 1).padStart(2, "0");
  return Date.parse(`${month}-${day}T00:00:00-03:00`);
}

export const weekReminderMs = (month: string, week: number) =>
  weekStartMs(month, week) + REMINDER_MS;

/** Manha do primeiro dia do mes seguinte. */
export const closingReminderMs = (month: string) =>
  weekStartMs(shiftMonth(month, 1), 1) + REMINDER_MS - 4 * DAY_MS;

/** A semana em que a meta comecou a valer. */
export function firstGoalWeek(month: string, createdAt: Date): number {
  return goalMonth(createdAt) === month ? goalWeek(createdAt) : 1;
}

/** "janeiro". So leva o ano quando ele e outro e o mes nao e vizinho. */
export function monthName(month: string, now: Date): string {
  const current = goalMonth(now);
  const isClear =
    month.slice(0, 4) === current.slice(0, 4) ||
    month === shiftMonth(current, 1) ||
    month === shiftMonth(current, -1);
  return new Intl.DateTimeFormat("pt-BR", {
    month: "long",
    ...(isClear ? {} : { year: "numeric" }),
    timeZone: "UTC",
  }).format(new Date(`${month}-01T00:00:00Z`));
}

/** O ultimo dia da semana: 7, 14, 21 ou o fim do mes. */
export function weekEndDay(month: string, week: number): number {
  return week < LAST_WEEK
    ? week * 7
    : new Date(Date.parse(`${shiftMonth(month, 1)}-01T00:00:00Z`) - DAY_MS)
        .getUTCDate();
}
