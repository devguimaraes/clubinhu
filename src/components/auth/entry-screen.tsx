import type { ReactNode } from "react";
import Link from "@/components/link";
import { ArrowLeft } from "lucide-react";
import {
  type CardColor,
  type EyeMood,
  Mascot,
  MemberCard,
  TiltCard,
} from "@/components/brand";
import { cn } from "@/lib/utils";

/** Botoes sobre o fundo tomate. */
export const PAPER_BUTTON =
  "bg-white text-brand-ink hover:bg-white/90 focus-visible:ring-white w-full";
export const INK_BUTTON =
  "bg-brand-ink text-white hover:bg-brand-ink/85 focus-visible:ring-white w-full";
export const GHOST_BUTTON =
  "text-white hover:bg-white/15 hover:text-white focus-visible:ring-white w-full";

function Claw({ className }: { className: string }) {
  return (
    <svg
      viewBox="0 0 60 44"
      aria-hidden="true"
      className={cn("absolute top-[-0.8%] z-10 w-[13%]", className)}
    >
      <path
        d="M4 0H56V22C56 32 42 34 39 24C37 36 23 36 21 24C18 34 4 32 4 22Z"
        fill="#5b76d6"
      />
    </svg>
  );
}

export interface EntryScreenProps {
  /** `full` pinta a tela toda; `form` deixa o formulario em fundo neutro. */
  tone?: "full" | "form";
  mood?: EyeMood;
  name?: string;
  handle?: string;
  photoUrl?: string;
  niche?: string;
  since?: string;
  /** Sem ela, vale a cor do arroba. */
  color?: CardColor;
  stamped?: boolean;
  /** Bate o selo ao entrar na tela. */
  stamping?: boolean;
  children: ReactNode;
}

/** O Pauta segura a carteirinha enquanto a pessoa entra no clube. */
export function EntryScreen({
  tone = "form",
  mood = "idle",
  name,
  handle,
  photoUrl,
  niche,
  since,
  color = handle ? undefined : "blue",
  stamped = false,
  stamping = false,
  children,
}: EntryScreenProps) {
  const full = tone === "full";
  return (
    <div
      className={cn(
        "flex min-h-dvh flex-col lg:flex-row",
        full && "bg-brand-tomato text-white"
      )}
    >
      <div
        aria-hidden="true"
        className={cn(
          "relative isolate flex shrink-0 justify-center overflow-hidden bg-brand-tomato px-6 pb-7 lg:sticky lg:top-0 lg:h-dvh lg:flex-1 lg:items-center lg:pt-32 lg:pb-8",
          "max-lg:short:pb-5",
          full ? "pt-34 max-lg:short:pt-22" : "pt-24 max-lg:short:pt-17"
        )}
      >
        <span
          className={cn(
            "rings absolute inset-0 -z-10 lg:[--rings-at:50%_56%]",
            // No convite o fundo continua igual ao lado: a onda some antes.
            full && "[mask-image:radial-gradient(closest-side,#000_45%,transparent)]"
          )}
        />
        <div
          className={cn(
            "card-fall w-full lg:max-w-[min(62%,24rem,40dvh)]",
            full
              ? "max-w-52 max-lg:short:max-w-30"
              : "max-w-34 max-lg:short:max-w-24"
          )}
        >
          <div className="relative -rotate-2">
            <Mascot
              mood={mood}
              crop="peek"
              decorative
              className="absolute bottom-[calc(100%-3px)] left-[9%] w-[82%]"
            />
            <TiltCard>
              <MemberCard
                name={name}
                handle={handle}
                photoUrl={photoUrl}
                niche={niche}
                since={since}
                color={color}
                mood={mood}
                stamped={stamped}
                stamping={stamping}
                alive
              />
            </TiltCard>
            <Claw className="left-[11%]" />
            <Claw className="right-[11%]" />
          </div>
        </div>
      </div>

      <main
        className={cn(
          "flex flex-1 flex-col px-6 pt-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] lg:justify-center lg:p-12",
          full ? "mx-auto w-full max-w-md lg:mx-0 lg:max-w-none" : ""
        )}
      >
        <div
          className={cn(
            "mx-auto flex w-full max-w-md flex-col gap-4",
            full && "flex-1 justify-between gap-8 lg:max-w-lg lg:flex-none"
          )}
        >
          {children}
        </div>
      </main>
    </div>
  );
}

export function EntryIntro({ title, text }: { title: string; text: ReactNode }) {
  return (
    <div className="space-y-3">
      <h1 className="text-5xl leading-[0.95] font-extrabold text-balance lg:text-7xl">
        {title}
      </h1>
      <div className="space-y-3 text-lg">{text}</div>
    </div>
  );
}

const TOTAL_STEPS = 3;

export function EntryHeading({
  title,
  text,
  step,
  back,
}: {
  title: string;
  text?: ReactNode;
  /** Passo atual do cadastro. */
  step?: 1 | 2 | 3;
  back?: { href: string } | { onClick: () => void };
}) {
  const backClasses =
    "-ml-3 flex size-11 items-center justify-center rounded-full outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring";
  const icon = <ArrowLeft className="size-[1.375rem]" aria-hidden="true" />;

  return (
    <div className="space-y-2">
      {back || step ? (
        <div className="flex min-h-11 items-center justify-between">
          {back && "href" in back ? (
            <Link href={back.href} aria-label="Voltar" className={backClasses}>
              {icon}
            </Link>
          ) : back ? (
            <button
              type="button"
              aria-label="Voltar"
              onClick={back.onClick}
              className={backClasses}
            >
              {icon}
            </button>
          ) : (
            <span />
          )}
          {step ? (
            <div
              role="img"
              aria-label={`Passo ${step} de ${TOTAL_STEPS}`}
              className="flex gap-1.5"
            >
              {Array.from({ length: TOTAL_STEPS }, (_, index) => (
                <span
                  key={index}
                  className={cn(
                    "h-2 rounded-full transition-[width,background-color] duration-300 motion-reduce:transition-none",
                    index + 1 === step ? "w-6.5 bg-primary" : "w-2 bg-rail"
                  )}
                />
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
      <h1 className="text-[2rem] leading-none font-extrabold text-balance lg:text-[2.75rem]">
        {title}
      </h1>
      {text ? <div className="text-muted-foreground">{text}</div> : null}
    </div>
  );
}
