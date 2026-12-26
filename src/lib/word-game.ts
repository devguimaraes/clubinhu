import { cookies, headers } from "next/headers";
import { sha256Hex } from "@/lib/crypto";
import { enforceUsageLimit } from "@/lib/rate-limit";
import {
  getRuntimeContext,
  requireServerMember,
  type RuntimeContext,
} from "@/lib/runtime";
import { IdentityError } from "@/modules/identity";
import {
  addGuess,
  adoptGuesses,
  cleanGuesses,
  getCurrentRound,
  getMemberGuesses,
  getNextRoundStart,
  getRoundNumber,
  getWordStreak,
  guessAsMember,
  toWordGameView,
  WordGameError,
  type WordGameView,
  type WordRound,
} from "@/modules/word-game";

const COOKIE = "palavrinha";
const COOKIE_DAYS = 90;

export interface WordGameState {
  game: WordGameView;
  /** Rodadas seguidas. Nulo para quem joga sem conta. */
  streak: number | null;
}

/** Quem nao entrou, ou nao pode entrar agora, joga como visita. */
async function findMemberId(runtime: RuntimeContext): Promise<string | null> {
  try {
    return (await requireServerMember({ runtime })).user.id;
  } catch (error) {
    if (error instanceof IdentityError) {
      return null;
    }
    throw error;
  }
}

/** O cookie guarda so os palpites; as marcas sao sempre refeitas aqui. */
async function readVisitorGuesses(round: WordRound): Promise<string[]> {
  const [roundId, ...guesses] = (
    (await cookies()).get(COOKIE)?.value ?? ""
  ).split(".");
  return roundId === round.id ? cleanGuesses(round, guesses) : [];
}

async function readMemberGuesses(
  runtime: RuntimeContext,
  round: WordRound,
  memberId: string
): Promise<string[]> {
  const saved = await getMemberGuesses(runtime.db, round.id, memberId);
  if (saved.length > 0) {
    return saved;
  }
  const asVisitor = await readVisitorGuesses(round);
  await adoptGuesses(runtime.db, round, memberId, asVisitor);
  return asVisitor;
}

async function toState(
  runtime: RuntimeContext,
  round: WordRound,
  guesses: readonly string[],
  memberId: string | null
): Promise<WordGameState> {
  const [number, streak] = await Promise.all([
    getRoundNumber(runtime.db, round),
    memberId ? getWordStreak(runtime.db, memberId) : null,
  ]);
  return { game: toWordGameView(round, number, guesses), streak };
}

export async function loadWordGame(
  runtime: RuntimeContext
): Promise<{
  isMember: boolean;
  state: WordGameState | null;
  nextStart: Date | null;
}> {
  const [memberId, round, nextStart] = await Promise.all([
    findMemberId(runtime),
    getCurrentRound(runtime.db),
    getNextRoundStart(runtime.db),
  ]);
  if (!round) {
    return { isMember: memberId !== null, state: null, nextStart };
  }
  const guesses = memberId
    ? await readMemberGuesses(runtime, round, memberId)
    : await readVisitorGuesses(round);
  return {
    isMember: memberId !== null,
    state: await toState(runtime, round, guesses, memberId),
    nextStart,
  };
}

export async function playWord(
  roundId: string,
  guess: string
): Promise<WordGameState> {
  const runtime = await getRuntimeContext();
  const [memberId, round] = await Promise.all([
    findMemberId(runtime),
    getCurrentRound(runtime.db),
  ]);
  if (!round || round.id !== roundId) {
    throw new WordGameError(
      "CONFLICT",
      409,
      "Já tem palavra nova. Recarregue a página para jogar."
    );
  }

  if (memberId) {
    await enforceUsageLimit(runtime.db, "guess", memberId);
    const guesses = await guessAsMember(runtime.db, round, memberId, guess);
    return toState(runtime, round, guesses, memberId);
  }

  const ip = (await headers()).get("cf-connecting-ip") ?? "local";
  await enforceUsageLimit(runtime.db, "guess", await sha256Hex(ip));
  const guesses = addGuess(round, await readVisitorGuesses(round), guess);
  (await cookies()).set(COOKIE, [round.id, ...guesses].join("."), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/palavrinha",
    maxAge: COOKIE_DAYS * 24 * 60 * 60,
  });
  return toState(runtime, round, guesses, null);
}

/** Para a landing e o menu: sem banco, o resto da pagina continua no ar. */
export async function hasWordGame(): Promise<boolean> {
  try {
    const { db } = await getRuntimeContext();
    return (await getCurrentRound(db)) !== null;
  } catch {
    return false;
  }
}
