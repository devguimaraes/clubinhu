/** Regra do jogo, sem banco. O navegador so usa os tipos e os limites daqui. */

export const MAX_GUESSES = 6;
export const WORD_LENGTH = { min: 4, max: 10 } as const;
/** Erros ate aparecer o resto da dica. */
export const MISSES_FOR_MORE = 3;

/** `hit`: lugar certo. `near`: tem, em outro lugar. `miss`: nao tem. */
export type LetterMark = "hit" | "near" | "miss";

/** Sem acento e em maiusculas: "métrica" e "METRICA" valem o mesmo. */
export function foldWord(value: string): string {
  return value
    .trim()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toUpperCase();
}

export function isPlainWord(value: string): boolean {
  return /^[A-Z]+$/.test(value);
}

/** Letra repetida so conta quantas vezes a palavra a tem, e o acerto vem antes. */
export function markGuess(word: string, guess: string): LetterMark[] {
  const answer = [...foldWord(word)];
  const letters = [...foldWord(guess)];
  const left = new Map<string, number>();
  answer.forEach((letter, index) => {
    if (letters[index] !== letter) {
      left.set(letter, (left.get(letter) ?? 0) + 1);
    }
  });
  return letters.map((letter, index) => {
    if (answer[index] === letter) {
      return "hit";
    }
    const remaining = left.get(letter) ?? 0;
    if (remaining === 0) {
      return "miss";
    }
    left.set(letter, remaining - 1);
    return "near";
  });
}

/**
 * A primeira frase da dica vale desde o comeco, e o resto depois de alguns
 * erros. Se o texto citar a palavra, ela sai coberta.
 */
export function visibleHints(
  hint: string,
  word: string,
  misses: number
): string[] {
  const answer = foldWord(word);
  const text = hint.replace(/[\p{L}\p{M}]+/gu, (token) =>
    foldWord(token).includes(answer) ? "_____" : token
  );
  const [, first, rest] = /^(.+?[.!?])\s+(.+)$/s.exec(text) ?? [];
  if (!first || !rest) {
    return [text];
  }
  return misses < MISSES_FOR_MORE ? [first] : [first, rest];
}

/** Uma palavra por linha: "PALAVRA | dica". Linha vazia e ignorada. */
export function parseWordList(text: string): { word: string; hint: string }[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [word = "", ...rest] = line.split("|");
      return { word: word.trim(), hint: rest.join("|").trim() };
    });
}
