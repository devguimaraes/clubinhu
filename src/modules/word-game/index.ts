import { and, asc, count, desc, eq, gt, isNull, lt, lte, sql } from "drizzle-orm";
import { z } from "zod";
import type { Database } from "@/db";
import type { UserRole } from "@/db/constants";
import { posts, wordPlays, wordRounds } from "@/db/schema";
import { dayKey } from "@/lib/relative-time";
import { WordGameError } from "./errors";
import {
  foldWord,
  isPlainWord,
  type LetterMark,
  markGuess,
  MAX_GUESSES,
  visibleHints,
  WORD_LENGTH,
} from "./marks";

export { WordGameError, type WordGameErrorCode } from "./errors";
export * from "./marks";

const DAY_MS = 24 * 60 * 60 * 1000;

export type WordRound = typeof wordRounds.$inferSelect;
export interface WordGameActor {
  userId: string;
  role: UserRole;
}

/** O que o navegador pode saber: a dica aos poucos, e a resposta so no fim. */
export interface WordGameView {
  roundId: string;
  /** Conta as rodadas que ja comecaram. */
  number: number;
  length: number;
  guesses: { letters: string; marks: LetterMark[] }[];
  status: "playing" | "won" | "lost";
  /** So as que ja valem. Vazio no fim, quando a dica inteira vai na resposta. */
  hints: string[];
  answer: { word: string; hint: string; postId: string | null } | null;
}

export async function getCurrentRound(
  db: Database,
  now: Date = new Date()
): Promise<WordRound | null> {
  const [round] = await db
    .select()
    .from(wordRounds)
    .where(lte(wordRounds.startsAt, now))
    .orderBy(desc(wordRounds.startsAt))
    .limit(1);
  return round ?? null;
}

export async function getNextRoundStart(
  db: Database,
  now: Date = new Date()
): Promise<Date | null> {
  const [round] = await db
    .select({ startsAt: wordRounds.startsAt })
    .from(wordRounds)
    .where(gt(wordRounds.startsAt, now))
    .orderBy(asc(wordRounds.startsAt))
    .limit(1);
  return round?.startsAt ?? null;
}

export async function getRoundNumber(
  db: Database,
  round: Pick<WordRound, "startsAt">
): Promise<number> {
  const [row] = await db
    .select({ value: count() })
    .from(wordRounds)
    .where(lte(wordRounds.startsAt, round.startsAt));
  return row?.value ?? 0;
}

function hasWon(round: WordRound, guesses: readonly string[]): boolean {
  return guesses.at(-1) === foldWord(round.word);
}

function isFinished(round: WordRound, guesses: readonly string[]): boolean {
  return guesses.length >= MAX_GUESSES || hasWon(round, guesses);
}

export function toWordGameView(
  round: WordRound,
  number: number,
  guesses: readonly string[]
): WordGameView {
  const answer = foldWord(round.word);
  const won = hasWon(round, guesses);
  const isOver = isFinished(round, guesses);
  return {
    roundId: round.id,
    number,
    length: answer.length,
    guesses: guesses.map((letters) => ({
      letters,
      marks: markGuess(answer, letters),
    })),
    status: won ? "won" : isOver ? "lost" : "playing",
    hints: isOver ? [] : visibleHints(round.hint, round.word, guesses.length),
    answer: isOver
      ? { word: round.word, hint: round.hint, postId: round.postId }
      : null,
  };
}

/** Confere o palpite e devolve a lista com ele. Errar aqui nao gasta tentativa. */
export function addGuess(
  round: WordRound,
  guesses: readonly string[],
  rawGuess: string
): string[] {
  const answer = foldWord(round.word);
  const guess = foldWord(rawGuess);
  if (isFinished(round, guesses)) {
    throw new WordGameError("CONFLICT", 409, "Você já terminou esta palavra.");
  }
  if (!isPlainWord(guess) || guess.length !== answer.length) {
    throw new WordGameError(
      "VALIDATION_ERROR",
      400,
      `A palavra tem ${answer.length} letras.`
    );
  }
  if (guesses.includes(guess)) {
    throw new WordGameError("VALIDATION_ERROR", 400, "Você já tentou essa.");
  }
  return [...guesses, guess];
}

/** Palpites guardados fora do banco podem vir mexidos: fica so o que vale. */
export function cleanGuesses(
  round: WordRound,
  raw: readonly string[]
): string[] {
  let guesses: string[] = [];
  for (const guess of raw.slice(0, MAX_GUESSES)) {
    try {
      guesses = addGuess(round, guesses, guess);
    } catch {
      return guesses;
    }
  }
  return guesses;
}

export async function getMemberGuesses(
  db: Database,
  roundId: string,
  userId: string
): Promise<string[]> {
  const [play] = await db
    .select({ guesses: wordPlays.guesses })
    .from(wordPlays)
    .where(and(eq(wordPlays.roundId, roundId), eq(wordPlays.userId, userId)))
    .limit(1);
  return play?.guesses ?? [];
}

export async function guessAsMember(
  db: Database,
  round: WordRound,
  userId: string,
  rawGuess: string,
  now: Date = new Date()
): Promise<string[]> {
  const before = await getMemberGuesses(db, round.id, userId);
  const guesses = addGuess(round, before, rawGuess);
  const finishedAt = isFinished(round, guesses) ? now : null;
  const values = { guesses, finishedAt, updatedAt: now };

  // So grava por cima do que leu: dois palpites juntos nao apagam um ao outro.
  const saved =
    before.length === 0
      ? await db
          .insert(wordPlays)
          .values({ roundId: round.id, userId, createdAt: now, ...values })
          .onConflictDoNothing()
          .returning({ roundId: wordPlays.roundId })
      : await db
          .update(wordPlays)
          .set(values)
          .where(
            and(
              eq(wordPlays.roundId, round.id),
              eq(wordPlays.userId, userId),
              eq(wordPlays.guesses, before)
            )
          )
          .returning({ roundId: wordPlays.roundId });
  if (saved.length === 0) {
    throw new WordGameError(
      "CONFLICT",
      409,
      "Esse palpite chegou junto com outro. Tente de novo."
    );
  }
  return guesses;
}

/**
 * Quem jogou de visita e depois criou a conta continua de onde parou. Nunca
 * troca o que o Member ja tem nesta rodada.
 */
export async function adoptGuesses(
  db: Database,
  round: WordRound,
  userId: string,
  guesses: readonly string[],
  now: Date = new Date()
): Promise<void> {
  if (guesses.length > 0) {
    await db
      .insert(wordPlays)
      .values({
        roundId: round.id,
        userId,
        guesses: [...guesses],
        finishedAt: isFinished(round, guesses) ? now : null,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoNothing();
  }
}

/**
 * Rodadas seguidas que a pessoa terminou. A atual, ainda aberta, nao quebra a
 * sequencia.
 */
export async function getWordStreak(
  db: Database,
  userId: string,
  now: Date = new Date()
): Promise<number> {
  const rounds = await db
    .select({ finishedAt: wordPlays.finishedAt })
    .from(wordRounds)
    .leftJoin(
      wordPlays,
      and(eq(wordPlays.roundId, wordRounds.id), eq(wordPlays.userId, userId))
    )
    .where(lte(wordRounds.startsAt, now))
    .orderBy(desc(wordRounds.startsAt))
    .limit(400);
  const played = rounds.map((round) => round.finishedAt !== null);
  const from = played[0] ? 0 : 1;
  const end = played.indexOf(false, from);
  return Math.max(0, (end === -1 ? played.length : end) - from);
}

function assertAdmin(actor: WordGameActor): void {
  if (actor.role !== "admin") {
    throw new WordGameError(
      "FORBIDDEN",
      403,
      "Só administradores cuidam das palavras."
    );
  }
}

const wordSchema = z
  .string()
  .trim()
  .transform((value) => value.normalize("NFC").toUpperCase())
  .refine(
    (value) => isPlainWord(foldWord(value)),
    "Use uma palavra só, sem espaço, número ou hífen."
  )
  .refine((value) => {
    const { length } = foldWord(value);
    return length >= WORD_LENGTH.min && length <= WORD_LENGTH.max;
  }, `A palavra precisa ter de ${WORD_LENGTH.min} a ${WORD_LENGTH.max} letras.`);
const hintSchema = z
  .string()
  .trim()
  .min(10, "Escreva a dica.")
  .max(240, "A dica pode ter no máximo 240 caracteres.");

const scheduleSchema = z.object({
  words: z
    .array(z.object({ word: wordSchema, hint: hintSchema }))
    .min(1, "Escreva pelo menos uma palavra.")
    .max(100, "Envie até 100 palavras por vez."),
});
export type ScheduleWordsInput = z.input<typeof scheduleSchema>;

const updateSchema = z.object({
  roundId: z.string().min(1),
  word: wordSchema,
  hint: hintSchema,
  /** Link do post no clube, ou vazio. */
  postLink: z.string().trim().max(500).default(""),
});
export type UpdateWordInput = z.input<typeof updateSchema>;

function parse<T>(schema: z.ZodType<T>, input: unknown, words?: string[]): T {
  const parsed = schema.safeParse(input);
  if (parsed.success) {
    return parsed.data;
  }
  const issue = parsed.error.issues[0];
  const message = issue?.message ?? "Confira os dados da palavra.";
  const at = issue?.path[0] === "words" ? issue.path[1] : undefined;
  throw new WordGameError(
    "VALIDATION_ERROR",
    400,
    typeof at === "number"
      ? `Linha ${at + 1} (${words?.[at] || "vazia"}): ${message}`
      : message
  );
}

export async function listRoundsForAdmin(
  db: Database,
  actor: WordGameActor
): Promise<(WordRound & { players: number })[]> {
  assertAdmin(actor);
  const rows = await db
    .select({ round: wordRounds, players: count(wordPlays.userId) })
    .from(wordRounds)
    .leftJoin(wordPlays, eq(wordPlays.roundId, wordRounds.id))
    .groupBy(wordRounds.id)
    .orderBy(asc(wordRounds.startsAt));
  return rows.map(({ round, players }) => ({ ...round, players }));
}

/** Meia-noite no fuso do clube. O Brasil nao tem horario de verao desde 2019. */
const startOfDay = (date: Date) =>
  new Date(`${dayKey(date)}T00:00:00-03:00`).getTime();

/** O dia seguinte ao da ultima palavra, ou hoje, se a fila ja acabou. */
function nextFreeDay(last: Date | undefined, now: Date): Date {
  const today = startOfDay(now);
  return new Date(last ? Math.max(startOfDay(last) + DAY_MS, today) : today);
}

export async function getNextFreeDay(
  db: Database,
  now: Date = new Date()
): Promise<Date> {
  const [last] = await db
    .select({ startsAt: wordRounds.startsAt })
    .from(wordRounds)
    .orderBy(desc(wordRounds.startsAt))
    .limit(1);
  return nextFreeDay(last?.startsAt, now);
}

/** Uma palavra por dia, no fim da fila. */
export async function scheduleWords(
  db: Database,
  actor: WordGameActor,
  input: ScheduleWordsInput,
  now: Date = new Date()
): Promise<number> {
  assertAdmin(actor);
  const { words } = parse(
    scheduleSchema,
    input,
    input.words.map((item) => item.word)
  );
  const existing = await db
    .select({ word: wordRounds.word, startsAt: wordRounds.startsAt })
    .from(wordRounds)
    .orderBy(desc(wordRounds.startsAt));
  const seen = new Set(existing.map((round) => foldWord(round.word)));
  for (const { word } of words) {
    if (seen.has(foldWord(word))) {
      throw new WordGameError(
        "VALIDATION_ERROR",
        400,
        `${word} já está na lista.`
      );
    }
    seen.add(foldWord(word));
  }

  const firstDay = nextFreeDay(existing[0]?.startsAt, now).getTime();
  const rows = words.map((item, index) => ({
    id: crypto.randomUUID(),
    ...item,
    startsAt: new Date(firstDay + index * DAY_MS),
    createdAt: now,
  }));
  // O D1 aceita 100 valores por comando, e cada linha usa seis.
  const inserts = [];
  for (let index = 0; index < rows.length; index += 15) {
    inserts.push(
      db.insert(wordRounds).values(rows.slice(index, index + 15))
    );
  }
  const [first, ...rest] = inserts;
  if (first) {
    await db.batch([first, ...rest]);
  }
  return rows.length;
}

function readPostId(link: string): string | null {
  if (!link) {
    return null;
  }
  const id = /(?:^|\/)([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})(?:[/?#]|$)/i.exec(
    link
  )?.[1];
  if (!id) {
    throw new WordGameError(
      "VALIDATION_ERROR",
      400,
      "Cole o link de um post daqui."
    );
  }
  return id.toLowerCase();
}

/** Depois que a palavra entra no ar, ela nao muda mais. */
export async function updateRound(
  db: Database,
  actor: WordGameActor,
  input: UpdateWordInput,
  now: Date = new Date()
): Promise<void> {
  assertAdmin(actor);
  const { roundId, word, hint, postLink } = parse(updateSchema, input);
  const rounds = await db.select().from(wordRounds);
  const round = rounds.find((item) => item.id === roundId);
  if (!round) {
    throw new WordGameError("NOT_FOUND", 404, "Essa palavra não existe mais.");
  }
  if (round.startsAt <= now && foldWord(word) !== foldWord(round.word)) {
    throw new WordGameError(
      "CONFLICT",
      409,
      "Essa palavra já entrou no ar e não muda mais."
    );
  }
  if (
    rounds.some(
      (item) => item.id !== roundId && foldWord(item.word) === foldWord(word)
    )
  ) {
    throw new WordGameError(
      "VALIDATION_ERROR",
      400,
      `${word} já está na lista.`
    );
  }
  const postId = readPostId(postLink);
  if (postId) {
    const [post] = await db
      .select({ id: posts.id })
      .from(posts)
      .where(and(eq(posts.id, postId), isNull(posts.deletedAt)))
      .limit(1);
    if (!post) {
      throw new WordGameError("NOT_FOUND", 404, "Esse post não existe mais.");
    }
  }
  await db
    .update(wordRounds)
    .set({ word, hint, postId })
    .where(eq(wordRounds.id, roundId));
}

/** As palavras seguintes adiantam um dia, para nenhum dia ficar sem a sua. */
export async function deleteRound(
  db: Database,
  actor: WordGameActor,
  roundId: string,
  now: Date = new Date()
): Promise<void> {
  assertAdmin(actor);
  const isUpcoming = and(
    eq(wordRounds.id, roundId),
    gt(wordRounds.startsAt, now)
  );
  const [round] = await db
    .select({ startsAt: wordRounds.startsAt })
    .from(wordRounds)
    .where(isUpcoming)
    .limit(1);
  if (!round) {
    throw new WordGameError(
      "CONFLICT",
      409,
      "Só dá para apagar uma palavra que ainda não entrou no ar."
    );
  }
  // A data e unica: passar por valores negativos evita que duas se cruzem.
  await db.batch([
    db.delete(wordRounds).where(isUpcoming),
    db
      .update(wordRounds)
      .set({ startsAt: sql`-${wordRounds.startsAt}` })
      .where(gt(wordRounds.startsAt, round.startsAt)),
    db
      .update(wordRounds)
      .set({ startsAt: sql`-${wordRounds.startsAt} - ${DAY_MS}` })
      .where(lt(wordRounds.startsAt, new Date(0))),
  ]);
}
