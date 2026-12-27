import { Eyes, type EyeMood } from "@/components/brand";
import { cn } from "@/lib/utils";
import type { LetterMark } from "@/modules/word-game/marks";

/** Os olhos contam o resultado; a cor so reforca. */
export const MARKS: Record<
  LetterMark,
  { mood: EyeMood; label: string; className: string }
> = {
  hit: {
    mood: "awake",
    label: "no lugar certo",
    className: "bg-brand-blue text-brand-ink",
  },
  near: {
    mood: "searching",
    label: "em outro lugar",
    className: "bg-brand-coral text-brand-ink",
  },
  miss: {
    mood: "asleep",
    label: "não tem",
    className: "bg-muted text-muted-foreground",
  },
};

export function describeGuess(letters: string, marks: readonly LetterMark[]) {
  return `${letters}: ${marks
    .map((mark, index) => `${letters[index]} ${MARKS[mark].label}`)
    .join(", ")}.`;
}

export function LetterTile({
  letter,
  mark,
  isNew = false,
  index = 0,
  size = "default",
}: {
  letter: string;
  mark?: LetterMark;
  /** Abre os olhos uma letra por vez. */
  isNew?: boolean;
  index?: number;
  size?: "default" | "lg";
}) {
  return (
    <span
      className={cn(
        "flex min-w-0 flex-col items-center justify-center font-heading leading-none font-extrabold",
        size === "lg"
          ? "aspect-[4/5] gap-2 rounded-2xl text-4xl sm:text-6xl"
          : // Quem monta a grade diz a altura, conforme o espaco que sobra.
            "h-(--tile) gap-0.5 rounded-xl text-[max(1rem,calc(var(--tile)*0.42))]",
        mark
          ? MARKS[mark].className
          : "border-2 border-input text-foreground",
        isNew && "word-reveal"
      )}
      style={isNew ? { animationDelay: `${index * 90}ms` } : undefined}
    >
      {letter}
      {mark ? (
        <Eyes
          mood={MARKS[mark].mood}
          className={
            size === "lg"
              ? "w-[66%]"
              : "w-[62%] max-w-[min(2rem,calc(var(--tile)*0.62))]"
          }
        />
      ) : null}
    </span>
  );
}
