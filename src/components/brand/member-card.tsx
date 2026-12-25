import Image from "next/image";
import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";
import { type EyeMood, EyePair } from "./eyes";
import { pickEyesAvatar } from "./eyes-avatar";
import { Logo } from "./logo";

/**
 * Medidas da carteirinha, na proporcao de um cartao de socio em pe. O card de
 * compartilhar desenha com os mesmos numeros.
 */
export const CARD = {
  width: 320,
  height: 508,
  radius: 24,
  margin: 22,
  eyes: { x: [87, 233], y: 190, r: 70, rim: 0.16 },
  photo: { x: 160, y: 196, r: 98, rim: 10 },
  ring: { step: 7, start: 4.8, end: 6.6 },
} as const;

/** Medida relativa a largura da carteirinha. */
const u = (px: number) => `${((px / CARD.width) * 100).toFixed(2)}cqw`;
const px = (value: number) => `${((value / CARD.width) * 100).toFixed(2)}%`;
const py = (value: number) => `${((value / CARD.height) * 100).toFixed(2)}%`;

export type CardColor = "tomato" | "blue" | "ink" | "yellow";
type BrandToken = CardColor | "white" | "coral" | "mint" | "lilac" | "paper";

export interface CardTheme {
  text: "white" | "ink";
  rim: BrandToken;
  seal: BrandToken;
  check: BrandToken;
  /** Cores que o brilho percorre em volta de cada olho. */
  foil: readonly BrandToken[];
}

export const CARD_THEMES: Record<CardColor, CardTheme> = {
  tomato: {
    text: "white",
    rim: "white",
    seal: "yellow",
    check: "ink",
    foil: ["yellow", "coral", "white", "lilac", "blue", "mint"],
  },
  blue: {
    text: "ink",
    rim: "ink",
    seal: "tomato",
    check: "white",
    foil: ["white", "yellow", "coral", "white", "mint", "lilac"],
  },
  ink: {
    text: "white",
    rim: "blue",
    seal: "tomato",
    check: "white",
    foil: ["blue", "lilac", "coral", "tomato", "yellow", "mint"],
  },
  yellow: {
    text: "ink",
    rim: "ink",
    seal: "tomato",
    check: "white",
    foil: ["white", "tomato", "coral", "white", "blue", "lilac"],
  },
};

/** A carteirinha tem a cor do avatar padrao: o mesmo arroba, a mesma cor. */
export function cardColorOf(handle: string): CardColor {
  return pickEyesAvatar(handle).background.replace(
    "bg-brand-",
    ""
  ) as CardColor;
}

/** Fundo que destaca cada carteirinha, no perfil e no video. */
export const CARD_STAGES: Record<CardColor, CardColor> = {
  tomato: "blue",
  blue: "tomato",
  ink: "yellow",
  yellow: "ink",
};

/** Corpo do nome para caber em duas linhas sem cortar a palavra mais longa. */
export function cardNameSize(name: string): number {
  const longest = Math.max(...name.split(" ").map((word) => word.length));
  return Math.round(Math.max(20, Math.min(54, 500 / longest, 960 / name.length)));
}

/*
 * Selo de membro verificado: "verified-seal" do thesvg (https://thesvg.org),
 * CC BY 4.0, com as cores da marca e sem as mascaras do original.
 */
export const SEAL_SHAPE =
  "M10.234 3.14L10.255 3.09A1.622 1.622 0 0 1 11.753 2.09L12.247 2.09A1.622 1.622 0 0 1 13.745 3.09L13.766 3.14A2.491 2.491 0 0 0 15.11 4.485A2.483 2.483 0 0 0 17.011 4.487L17.065 4.465A1.629 1.629 0 0 1 18.839 4.819L19.181 5.161A1.629 1.629 0 0 1 19.535 6.935L19.513 6.989A2.483 2.483 0 0 0 19.515 8.89A2.491 2.491 0 0 0 20.86 10.234L20.91 10.255A1.622 1.622 0 0 1 21.91 11.753L21.91 12.247A1.622 1.622 0 0 1 20.91 13.745L20.86 13.766A2.491 2.491 0 0 0 19.515 15.11A2.483 2.483 0 0 0 19.513 17.011L19.535 17.065A1.629 1.629 0 0 1 19.181 18.839L18.839 19.181A1.629 1.629 0 0 1 17.065 19.535L17.011 19.513A2.483 2.483 0 0 0 15.11 19.515A2.491 2.491 0 0 0 13.766 20.86L13.745 20.91A1.622 1.622 0 0 1 12.247 21.91L11.753 21.91A1.622 1.622 0 0 1 10.255 20.91L10.234 20.86A2.491 2.491 0 0 0 8.89 19.515A2.483 2.483 0 0 0 6.989 19.513L6.935 19.535A1.629 1.629 0 0 1 5.161 19.181L4.819 18.839A1.629 1.629 0 0 1 4.465 17.065L4.487 17.011A2.483 2.483 0 0 0 4.485 15.11A2.491 2.491 0 0 0 3.14 13.766L3.09 13.745A1.622 1.622 0 0 1 2.09 12.247L2.09 11.753A1.622 1.622 0 0 1 3.09 10.255L3.14 10.234A2.491 2.491 0 0 0 4.485 8.89A2.483 2.483 0 0 0 4.487 6.989L4.465 6.935A1.629 1.629 0 0 1 4.819 5.161L5.161 4.819A1.629 1.629 0 0 1 6.935 4.465L6.989 4.487A2.483 2.483 0 0 0 8.89 4.485A2.491 2.491 0 0 0 10.234 3.14Z";
export const SEAL_CHECK =
  "M8 12.5L9.687 14.187A1.696 1.696 0 0 0 12.189 14.073L16 9.5";

const tokenColor = (token: BrandToken) =>
  token === "white" ? "#ffffff" : `var(--brand-${token})`;

/** So quem confirmou o e-mail vira membro, entao todo membro e verificado. */
export function VerifiedSeal({
  color = "tomato",
  check = "white",
  className,
}: {
  color?: BrandToken;
  check?: BrandToken;
  className?: string;
}) {
  return (
    <svg
      viewBox="1 1 22 22"
      role="img"
      aria-label="Membro verificado"
      className={cn("block shrink-0", className)}
    >
      <path d={SEAL_SHAPE} fill={tokenColor(color)} />
      <path
        d={SEAL_CHECK}
        fill="none"
        stroke={tokenColor(check)}
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Aneis que saem de um ponto, como num CD. Com dois olhos, cada metade tem os
 * seus e a da direita e a da esquerda espelhada, para a luz nao ter emenda.
 */
function Foil({ x, y, paired }: { x: number; y: number; paired: boolean }) {
  const half = "[clip-path:inset(0_50%_0_0)]";
  const sides = paired ? [half, cn(half, "-scale-x-100")] : [""];
  return (
    <div
      aria-hidden="true"
      style={{ "--ring-x": px(x), "--ring-y": py(y) } as CSSProperties}
    >
      {sides.flatMap((side, index) => [
        <span key={`rings-${index}`} className={cn("card-rings", side)} />,
        <span key={`rays-${index}`} className={cn("card-rays", side)} />,
      ])}
    </div>
  );
}

function GiantEyes({
  color,
  mood,
  alive,
}: {
  color: CardColor;
  mood: EyeMood;
  alive?: boolean;
}) {
  const { eyes } = CARD;
  return (
    <>
      <Foil x={eyes.x[0]} y={eyes.y} paired />
      <svg
        viewBox={`0 0 ${CARD.width} ${CARD.height}`}
        aria-hidden="true"
        className="absolute inset-0 size-full"
      >
        <EyePair
          cx={eyes.x}
          cy={eyes.y}
          r={eyes.r}
          rim={eyes.rim}
          rimColor={tokenColor(CARD_THEMES[color].rim)}
          mood={mood}
          alive={alive}
        />
      </svg>
    </>
  );
}

function CardBody({
  color,
  children,
}: {
  color: CardColor;
  children: ReactNode;
}) {
  const theme = CARD_THEMES[color];
  const foil = [...theme.foil, theme.foil[0] ?? "white"]
    .map(tokenColor)
    .join(",");
  return (
    <div
      className="relative overflow-hidden shadow-[0_24px_48px_-16px_rgb(28_24_48/0.5)]"
      style={
        {
          aspectRatio: `${CARD.width} / ${CARD.height}`,
          borderRadius: u(CARD.radius),
          background: tokenColor(color),
          color: tokenColor(theme.text),
          "--foil": foil,
        } as CSSProperties
      }
    >
      {children}
      <span
        aria-hidden="true"
        className="absolute left-1/2 -translate-x-1/2 rounded-full bg-black/45 shadow-[inset_0_1px_2px_rgb(0_0_0/0.6),0_1px_0_rgb(255_255_255/0.25)]"
        style={{ top: u(13), width: u(50), height: u(9) }}
      />
      <span aria-hidden="true" className="card-glare" />
      <span aria-hidden="true" className="card-rim" />
    </div>
  );
}

export interface MemberCardProps {
  name?: string;
  handle?: string;
  photoUrl?: string;
  /** Area do Member, como "Social Media". */
  niche?: string;
  /** Mes e ano da entrada, como "dez 2026". */
  since?: string;
  /** Sem ela, vale a cor do arroba. */
  color?: CardColor;
  mood?: EyeMood;
  /** Olhos que piscam e seguem a inclinacao. Use dentro de `TiltCard`. */
  alive?: boolean;
  /** Sem selo enquanto a pessoa ainda preenche. */
  stamped?: boolean;
  /** Anima a batida do selo. */
  stamping?: boolean;
  className?: string;
}

/**
 * Carteirinha do Member. E um objeto: tem as mesmas cores nos dois temas e
 * escala inteira com a largura do elemento pai.
 */
export function MemberCard({
  name = "seu nome aqui",
  handle = "seuarroba",
  photoUrl,
  niche,
  since,
  color = cardColorOf(handle),
  mood = "idle",
  alive = false,
  stamped = true,
  stamping = false,
  className,
}: MemberCardProps) {
  const theme = CARD_THEMES[color];
  const { photo } = CARD;
  const inset = u(CARD.margin);

  return (
    <div className={cn("@container w-full", className)}>
      <CardBody color={color}>
        {photoUrl ? (
          <>
            <Foil x={photo.x} y={photo.y} paired={false} />
            <div
              className="absolute overflow-hidden rounded-full bg-brand-sky"
              style={{
                left: px(photo.x - photo.r),
                top: py(photo.y - photo.r),
                width: u(photo.r * 2),
                height: u(photo.r * 2),
                border: `${u(photo.rim)} solid ${tokenColor(theme.rim)}`,
              }}
            >
              <Image src={photoUrl} alt="" fill className="object-cover" />
            </div>
          </>
        ) : (
          <GiantEyes color={color} mood={mood} alive={alive} />
        )}

        <div
          className="absolute flex items-center justify-between"
          style={{ insetInline: inset, top: u(38) }}
        >
          <div style={{ width: u(118) }}>
            <Logo className="w-full" />
          </div>
          <p
            className="text-right leading-tight font-semibold"
            style={{ fontSize: u(12.5) }}
          >
            {since ? "Membro desde" : "Carteirinha"}
            <br />
            {since ?? "de membro"}
          </p>
        </div>

        <div className="absolute" style={{ insetInline: inset, bottom: u(24) }}>
          <p
            className="line-clamp-3 pb-[0.12em] font-heading leading-[0.95] font-extrabold tracking-[-0.01em] text-balance wrap-anywhere"
            style={{ fontSize: u(cardNameSize(name)) }}
          >
            {name}
          </p>
          <div
            className="flex items-end justify-between gap-2 leading-[1.35]"
            style={{ marginTop: u(6), fontSize: u(16), minHeight: u(44) }}
          >
            <div className="min-w-0">
              <p className="truncate font-semibold">@{handle}</p>
              {niche ? <p className="truncate font-medium">{niche}</p> : null}
            </div>
            {stamped ? (
              <div
                className={cn("shrink-0", stamping && "stamp-thump")}
                style={{ width: u(62), margin: u(-8) }}
              >
                <VerifiedSeal
                  color={theme.seal}
                  check={theme.check}
                  className="w-full -rotate-10"
                />
              </div>
            ) : null}
          </div>
        </div>
      </CardBody>
    </div>
  );
}

/** Palco da carteirinha: a cor que contrasta e os aneis saindo de tras dela. */
export function CardStage({
  color,
  className,
  children,
}: {
  /** Cor da carteirinha, nao do palco. */
  color: CardColor;
  className?: string;
  children: ReactNode;
}) {
  const stage = CARD_STAGES[color];
  const isDark = CARD_THEMES[stage].text === "white";
  return (
    <div
      className={cn(
        "rings flex justify-center overflow-clip rounded-[1.75rem] [--rings-at:50%_42%]",
        className
      )}
      style={
        {
          backgroundColor: tokenColor(stage),
          "--rings-color": isDark
            ? "rgb(255 255 255 / 0.08)"
            : "rgb(28 24 48 / 0.07)",
        } as CSSProperties
      }
    >
      {children}
    </div>
  );
}

/** Verso: enquanto a frente esta acordada, este lado dorme. */
export function MemberCardBack({
  color,
  className,
}: {
  color: CardColor;
  className?: string;
}) {
  return (
    <div className={cn("@container w-full", className)}>
      <CardBody color={color}>
        <GiantEyes color={color} mood="asleep" />
        <div
          className="absolute flex flex-col"
          style={{ insetInline: u(CARD.margin), bottom: u(28), gap: u(14) }}
        >
          <p
            className="font-heading leading-[0.95] font-extrabold text-balance"
            style={{ fontSize: u(40) }}
          >
            Achou por aí? Devolve no grupinho.
          </p>
          <p className="font-medium" style={{ fontSize: u(16) }}>
            Pessoal e sem palestrinha.
          </p>
        </div>
      </CardBody>
    </div>
  );
}
