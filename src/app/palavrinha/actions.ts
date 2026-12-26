"use server";

import { z } from "zod";
import { getActionErrorMessage } from "@/lib/presentation";
import { playWord, type WordGameState } from "@/lib/word-game";

const guessSchema = z.object({
  roundId: z.string().min(1).max(64),
  guess: z.string().min(1).max(32),
});

export type GuessResult =
  | { ok: true; state: WordGameState }
  | { ok: false; error: string };

export async function guessWordAction(rawInput: unknown): Promise<GuessResult> {
  try {
    const { roundId, guess } = guessSchema.parse(rawInput);
    return { ok: true, state: await playWord(roundId, guess) };
  } catch (error) {
    return {
      ok: false,
      error: getActionErrorMessage(
        error,
        "O palpite não chegou. Tente de novo."
      ),
    };
  }
}
