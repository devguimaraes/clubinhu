"use client";

import {
  type EyeMood,
  Eyes,
  Mascot,
  MemberCard,
} from "@/components/brand";
import { cn } from "@/lib/utils";

const ROWS: readonly (readonly { text: string; mood: EyeMood }[])[] = [
  [
    { text: "só uma alteraçãozinha", mood: "tired" },
    { text: "faz um que viralize", mood: "awake" },
    { text: "cabe mais um Reels no pacote?", mood: "doubtful" },
    { text: "é rapidinho", mood: "angry" },
    { text: "meu sobrinho faz", mood: "idle" },
  ],
  [
    { text: "posta ainda hoje?", mood: "awake" },
    { text: "gostei, mas não é isso", mood: "doubtful" },
    { text: "aprovo amanhã sem falta", mood: "searching" },
    { text: "me manda o editável", mood: "angry" },
    { text: "o logo pode ser maior?", mood: "tired" },
  ],
];

const EYE_COLORS = [
  "text-brand-blue",
  "text-brand-yellow",
  "text-brand-coral",
  "text-brand-mint",
  "text-brand-lilac",
] as const;

/** O que todo cliente fala, uma linha para cada lado. */
function Strip() {
  return (
    <div className="strip w-full overflow-clip">
      {ROWS.map((row, rowIndex) => (
        <div
          key={row[0]?.text}
          className={cn(
            "strip-row flex w-max items-center",
            rowIndex === 1 && "mt-3 [animation-direction:reverse] sm:mt-5"
          )}
        >
          {[0, 1].flatMap((copy) =>
            row.map((item, index) => (
              <span
                key={`${copy}-${item.text}`}
                className="flex shrink-0 items-center font-heading text-[clamp(1.875rem,5vw,4rem)] leading-tight font-extrabold whitespace-nowrap"
              >
                {item.text}
                <Eyes
                  mood={item.mood}
                  className={cn(
                    "mx-[0.4em] w-[1.7em]",
                    EYE_COLORS[(index + rowIndex * 2) % EYE_COLORS.length]
                  )}
                />
              </span>
            ))
          )}
        </div>
      ))}
    </div>
  );
}

/** O Pauta com o microfone, na borda de baixo do painel. */
function Host() {
  return (
    <Mascot
      name="pauta"
      mood="happy"
      item="microphone"
      className="-mb-5 w-52 sm:w-64 lg:w-80"
      decorative
    />
  );
}

/** Tres carteirinhas em leque, cortadas pela borda do painel. */
function Cards() {
  return (
    <div className="scroll-drop relative h-full w-full max-w-72">
      <div className="absolute top-8 left-0 w-1/2 origin-bottom-right -rotate-12">
        <MemberCard name="Rita Nunes" handle="ritanunes" color="tomato" />
      </div>
      <div className="absolute top-8 right-0 w-1/2 origin-bottom-left rotate-12">
        <MemberCard name="Teo Prado" handle="teoprado" color="blue" />
      </div>
      <div className="absolute top-2 left-1/2 w-[58%] -translate-x-1/2">
        <MemberCard
          name="Bia Rocha"
          handle="biarocha"
          color="ink"
          niche="Social Media"
          mood="happy"
        />
      </div>
    </div>
  );
}

const VISUALS = {
  strip: Strip,
  host: Host,
  cards: Cards,
} as const;

export type VisualName = keyof typeof VISUALS;

export default function Visuals({ name }: { name: VisualName }) {
  const Drawing = VISUALS[name];
  return <Drawing />;
}
