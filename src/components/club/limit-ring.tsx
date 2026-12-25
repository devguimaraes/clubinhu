import { cn } from "@/lib/utils";

/** O anel so aparece nos ultimos 10% do limite. */
const WARN_SHARE = 0.1;
const LAST_CALL = 50;
const SPOKEN_STEP = 50;
const RADIUS = 15;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/** Quanto texto ainda cabe. O campo para de aceitar letra no limite. */
export function LimitRing({
  length,
  max,
  className,
}: {
  length: number;
  max: number;
  className?: string;
}) {
  const left = Math.max(0, max - length);
  const room = max * WARN_SHARE;
  if (left > room) {
    return null;
  }

  return (
    <span
      className={cn(
        "pop-in relative flex size-9 items-center justify-center text-[0.6875rem] font-bold tabular-nums",
        left <= LAST_CALL ? "text-primary-text" : "text-muted-foreground",
        className
      )}
    >
      <svg
        viewBox="0 0 36 36"
        className="absolute inset-0 -rotate-90 fill-none stroke-current stroke-3"
        aria-hidden="true"
      >
        <circle cx="18" cy="18" r={RADIUS} className="opacity-20" />
        <circle
          cx="18"
          cy="18"
          r={RADIUS}
          strokeLinecap="round"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={CIRCUMFERENCE * (left / room)}
        />
      </svg>
      <span aria-hidden="true">{left}</span>
      {/* De 50 em 50, para o leitor de tela nao falar a cada letra. */}
      <span role="status" className="sr-only">
        {left === 0
          ? "O texto chegou no limite."
          : `Cabem mais ${Math.ceil(left / SPOKEN_STEP) * SPOKEN_STEP} caracteres, no máximo.`}
      </span>
    </span>
  );
}
