import { useId } from "react";
import { cn } from "@/lib/utils";

/**
 * Expressoes dos olhos da marca. O estado do produto que cada uma representa
 * esta em docs/DESIGN_SYSTEM.md.
 */
export const EYE_MOODS = [
  "idle",
  "awake",
  "searching",
  "happy",
  "love",
  "tired",
  "doubtful",
  "asleep",
  "angry",
] as const;

export type EyeMood = (typeof EYE_MOODS)[number];

export interface EyeShape {
  /** Abertura da palpebra, de 0 (fechada) a 1 (aberta). */
  open: number;
  /** Inclinacao da palpebra em graus. */
  tilt: number;
  /** Deslocamento da pupila em fracao do raio interno. */
  look: readonly [x: number, y: number];
  /** Raio da pupila em fracao do raio interno. */
  pupil: number;
}

type OpenMood = Exclude<EyeMood, "happy" | "love" | "asleep">;

const IDLE: EyeShape = { open: 0.52, tilt: 0, look: [0.36, 0.26], pupil: 0.5 };
const AWAKE: EyeShape = { open: 1, tilt: 0, look: [0, 0], pupil: 0.34 };
const SEARCHING: EyeShape = {
  open: 0.72,
  tilt: 0,
  look: [0.5, 0.06],
  pupil: 0.46,
};

export const EYE_SHAPES: Record<OpenMood, readonly [left: EyeShape, right: EyeShape]> = {
  idle: [IDLE, IDLE],
  awake: [AWAKE, AWAKE],
  searching: [SEARCHING, SEARCHING],
  tired: [
    { open: 0.27, tilt: 5, look: [0.12, 0.6], pupil: 0.46 },
    { open: 0.27, tilt: -5, look: [0.12, 0.6], pupil: 0.46 },
  ],
  doubtful: [
    { open: 0.4, tilt: 0, look: [0.4, 0.36], pupil: 0.5 },
    { open: 0.92, tilt: 0, look: [0.4, 0.06], pupil: 0.42 },
  ],
  angry: [
    { open: 0.62, tilt: 20, look: [0.26, 0.2], pupil: 0.46 },
    { open: 0.62, tilt: -20, look: [0, 0.2], pupil: 0.46 },
  ],
};

export const HAPPY_EYE = "M-23 11C-15 -18 15 -18 23 11";
const LOVE = "M0 30C-50 -2 -26 -38 0 -14C26 -38 50 -2 0 30Z";
export const ASLEEP_EYE = "M-24 4C-14 20 14 20 24 4";
/** Raio interno em que os tracados acima foram desenhados. */
export const EYE_PATH_RADIUS = 46;

export interface EyePairProps {
  /** Centro horizontal de cada olho. */
  cx: readonly [left: number, right: number];
  cy: number;
  r: number;
  mood?: EyeMood;
  /** Espessura do aro em fracao do raio. */
  rim?: number;
  /** Cor do aro. */
  rimColor?: string;
  animated?: boolean;
  /**
   * Piscam de vez em quando e seguem `--look-x` e `--look-y` (-1 a 1), que o
   * elemento pai define. Use no maximo um par por tela.
   */
  alive?: boolean;
}

/** Desenha os dois olhos dentro de um `<svg>` existente. */
export function EyePair({
  cx,
  cy,
  r,
  mood = "idle",
  rim = 0.22,
  rimColor = "currentColor",
  animated = false,
  alive = false,
}: EyePairProps) {
  const id = useId();
  const inner = r * (1 - rim);
  const scale = inner / EYE_PATH_RADIUS;

  return cx.map((x, index) => {
    const clipId = `${id}-${index}`;
    let content;

    if (mood === "happy" || mood === "love" || mood === "asleep") {
      content = (
        <g transform={`scale(${scale})`}>
          {mood === "asleep" ? (
            <circle r={EYE_PATH_RADIUS} fill="var(--brand-tomato)" />
          ) : null}
          {mood === "love" ? (
            <path d={LOVE} fill="var(--brand-tomato)" />
          ) : (
            <path
              d={mood === "happy" ? HAPPY_EYE : ASLEEP_EYE}
              fill="none"
              stroke="var(--brand-ink)"
              strokeWidth={mood === "happy" ? 13 : 9}
              strokeLinecap="round"
            />
          )}
        </g>
      );
    } else {
      const { open, tilt, look, pupil } = EYE_SHAPES[mood][index === 0 ? 0 : 1];
      content = (
        <>
          <clipPath id={clipId}>
            <circle r={inner} />
          </clipPath>
          <g clipPath={`url(#${clipId})`}>
            <circle
              cx={inner * look[0]}
              cy={inner * look[1]}
              r={inner * pupil}
              fill="var(--brand-ink)"
              className={cn(animated && "eyes-search", alive && "eyes-look")}
              style={
                animated || alive
                  ? {
                      ["--eyes-travel" as string]: `${-2 * inner * look[0]}px`,
                      ["--eyes-reach" as string]: `${inner * 0.2}px`,
                    }
                  : undefined
              }
            />
            {open < 1 ? (
              <rect
                x={-1.6 * inner}
                y={-2 * inner}
                width={3.2 * inner}
                height={inner + 2 * inner * (1 - open)}
                fill="var(--brand-tomato)"
                className={alive ? "eyes-blink" : undefined}
                style={
                  alive
                    ? { ["--eyes-drop" as string]: `${2 * inner * open}px` }
                    : undefined
                }
                transform={tilt === 0 ? undefined : `rotate(${tilt})`}
              />
            ) : null}
          </g>
        </>
      );
    }

    return (
      <g key={clipId} transform={`translate(${x} ${cy})`}>
        <circle r={r} fill={rimColor} />
        <circle r={inner} fill="#ffffff" />
        {content}
      </g>
    );
  });
}

export interface EyesProps {
  mood?: EyeMood;
  /** Texto alternativo. Sem ele, os olhos sao decorativos. */
  label?: string;
  /** Move as pupilas de um lado para o outro. Use com `mood="searching"`. */
  animated?: boolean;
  /** Largura via classe, por exemplo `w-16`. A cor do texto define o aro. */
  className?: string;
}

/** Simbolo da marca: o par de olhos do logo. */
export function Eyes({ mood, label, animated, className }: EyesProps) {
  return (
    <svg
      viewBox="0 0 212 104"
      className={cn("block h-auto w-16 shrink-0", className)}
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
    >
      <EyePair cx={[52, 160]} cy={52} r={52} mood={mood} animated={animated} />
    </svg>
  );
}

/** Indicador de carregamento de pagina ou secao. */
export function EyesLoader({
  label = "Carregando",
  className,
}: Pick<EyesProps, "label" | "className">) {
  return (
    <div role="status" className="inline-flex">
      <span className="sr-only">{label}</span>
      <Eyes mood="searching" animated className={className} />
    </div>
  );
}
