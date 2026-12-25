"use client";

import { useEffect, useEffectEvent, useRef } from "react";
import { Logo, Mascot } from "@/components/brand";
import { Stamp } from "@/components/brand/member-card";

const COLOR_NAMES = [
  "tomato",
  "blue",
  "sky",
  "ink",
  "paper",
  "yellow",
] as const;
export type BrandColor = (typeof COLOR_NAMES)[number];

const PIECES = {
  logoLight: { width: 931, height: 211 },
  logoDark: { width: 931, height: 211 },
  courier: { width: 880, height: 1000 },
  peek: { width: 640, height: 408 },
  stamp: { width: 360, height: 360 },
} as const;
type PieceName = keyof typeof PIECES;

/** Tudo o que o card precisa e que so existe dentro da pagina. */
export interface ShareKit {
  colors: Record<BrandColor, string>;
  fonts: { heading: string; body: string; handwriting: string };
  pieces: Record<PieceName, HTMLImageElement>;
}

/**
 * Pecas da marca, escondidas na pagina, que viram imagem para o canvas. O
 * efeito mora aqui porque a folha monta o conteudo num portal, depois do pai.
 */
export function ShareKitSource({
  onReady,
  onError,
}: {
  onReady: (kit: ShareKit) => void;
  onError: () => void;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const report = useEffectEvent((kit: ShareKit | null) =>
    kit ? onReady(kit) : onError()
  );

  useEffect(() => {
    let active = true;
    if (ref.current) {
      buildKit(ref.current).then(
        (kit) => active && report(kit),
        () => active && report(null)
      );
    }
    return () => {
      active = false;
    };
  }, []);

  return (
    <div ref={ref} hidden>
      <span data-piece="logoLight" style={{ color: "#ffffff" }}>
        <Logo />
      </span>
      <span data-piece="logoDark" style={{ color: "var(--brand-ink)" }}>
        <Logo />
      </span>
      <span data-piece="courier">
        <Mascot name="pauta" mood="happy" item="envelope" decorative />
      </span>
      <span data-piece="peek">
        <Mascot name="pauta" crop="peek" decorative />
      </span>
      <span data-piece="stamp">
        <Stamp />
      </span>
    </div>
  );
}

async function toImage(
  holder: HTMLElement,
  size: { width: number; height: number },
  colors: Record<BrandColor, string>
): Promise<HTMLImageElement> {
  const svg = holder.querySelector("svg");
  if (!svg) {
    throw new Error("Brand piece not found");
  }
  const copy = svg.cloneNode(true) as SVGSVGElement;
  copy.setAttribute("width", String(size.width));
  copy.setAttribute("height", String(size.height));
  // Fora da pagina a imagem nao enxerga as variaveis nem a cor herdada.
  const inherited = holder.style.color === "" ? "none" : holder.style.color;
  let markup = new XMLSerializer()
    .serializeToString(copy)
    .replaceAll("currentColor", inherited);
  for (const name of COLOR_NAMES) {
    markup = markup.replaceAll(`var(--brand-${name})`, colors[name]);
  }
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`;
  await image.decode();
  return image;
}

async function buildKit(source: HTMLElement): Promise<ShareKit> {
  const styles = getComputedStyle(document.documentElement);
  const read = (name: string) => styles.getPropertyValue(name).trim();
  const colors = Object.fromEntries(
    COLOR_NAMES.map((name) => [name, read(`--brand-${name}`)])
  ) as Record<BrandColor, string>;
  const fonts = {
    heading: `${read("--font-gabarito")}, sans-serif`,
    body: `${read("--font-schibsted")}, sans-serif`,
    handwriting: `${read("--font-caveat")}, cursive`,
  };

  const [entries] = await Promise.all([
    Promise.all(
      (Object.keys(PIECES) as PieceName[]).map(async (name) => {
        const holder = source.querySelector<HTMLElement>(
          `[data-piece="${name}"]`
        );
        if (!holder) {
          throw new Error(`Brand piece ${name} not found`);
        }
        // `var()` na cor do suporte vira o valor final antes de serializar.
        if (name === "logoDark") {
          holder.style.color = colors.ink;
        }
        return [name, await toImage(holder, PIECES[name], colors)] as const;
      })
    ),
    // O canvas nao espera a fonte: sem isto o primeiro quadro sai em Arial.
    // A reserva do Next usa a Arial do sistema e falha onde ela nao existe
    // (Android, Linux). A fonte da marca ja carregou, entao a falha nao importa.
    ...[
      `800 100px ${fonts.heading}`,
      `500 40px ${fonts.body}`,
      `700 40px ${fonts.body}`,
      `600 60px ${fonts.handwriting}`,
    ].map((font) => document.fonts.load(font, "ação").catch(() => [])
    ),
  ]);

  return {
    colors,
    fonts,
    pieces: Object.fromEntries(entries) as ShareKit["pieces"],
  };
}
