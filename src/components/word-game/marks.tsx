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
        "flex min-w-0 flex-col items-center justify-center font-heading font-extrabold",
        size === "lg"
          ? "aspect-[4/5] gap-2 rounded-2xl text-4xl leading-none sm:text-6xl sm:leading-none"
          : // Estica com a grade; letra e olhos acompanham a altura da tela.
            "gap-0.5 rounded-[clamp(0.4rem,24%,0.75rem)] text-[clamp(1rem,calc(6dvh-1.15rem),1.5rem)] leading-none",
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
              : "w-[62%] max-w-[clamp(1.1rem,calc(6dvh-0.9rem),2rem)]"
          }
        />
      ) : null}
    </span>
  );
}
