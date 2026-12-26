/** Regra do jogo, sem banco. O navegador so usa os tipos e os limites daqui. */

export const MAX_GUESSES = 6;
export const WORD_LENGTH = { min: 4, max: 10 } as const;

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

/** Uma palavra por linha: "PALAVRA | explicação". Linha vazia e ignorada. */
export function parseWordList(
  text: string
): { word: string; explanation: string }[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [word = "", ...rest] = line.split("|");
      return { word: word.trim(), explanation: rest.join("|").trim() };
    });
}
