import { cn } from "@/lib/utils";
import { Eyes, type EyeMood } from "./eyes";

const BACKGROUNDS = [
  "bg-brand-tomato",
  "bg-brand-blue",
  "bg-brand-ink",
  "bg-brand-yellow",
] as const;

const MOODS = ["idle", "searching", "happy", "awake"] as const satisfies
  readonly EyeMood[];

/** Escolha estavel: o mesmo `seed` sempre gera o mesmo avatar. */
export function pickEyesAvatar(seed: string) {
  let hash = 0;
  for (const char of seed) {
    hash = (Math.imul(hash, 31) + (char.codePointAt(0) ?? 0)) >>> 0;
  }
  return {
    background: BACKGROUNDS[hash % BACKGROUNDS.length] ?? BACKGROUNDS[0],
    mood:
      MOODS[Math.floor(hash / BACKGROUNDS.length) % MOODS.length] ?? MOODS[0],
  };
}

export interface EyesAvatarProps {
  /** Identificador estavel do Member, como o `@handle`. */
  seed: string;
  /** Expressao temporaria, por exemplo `love` logo depois de uma curtida. */
  mood?: EyeMood;
  className?: string;
}

/**
 * Avatar de quem nao tem foto. Preenche o elemento pai, entao pode ir dentro
 * de `AvatarFallback`. O nome do Member deve aparecer em texto ao lado.
 */
export function EyesAvatar({ seed, mood, className }: EyesAvatarProps) {
  const picked = pickEyesAvatar(seed);

  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex size-full items-center justify-center rounded-full text-white",
        picked.background,
        className
      )}
    >
      <Eyes mood={mood ?? picked.mood} className="w-[76%]" />
    </span>
  );
}
