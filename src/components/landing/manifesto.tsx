"use client"; // Texto fixo: como arquivo estatico nao vai duas vezes no HTML.

import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";

const LINES = [
  "Grupo de mensagem vira bom dia.",
  "Rede social vira palanque.",
  "Faltava um lugar para falar de trabalho com quem entende o trabalho.",
] as const;

const TOTAL = LINES.join(" ").split(" ").length;

/** Cada palavra com a sua posicao na frase toda, de 0 a 1. */
const WORDS = LINES.map((line, index) => {
  const before = LINES.slice(0, index).join(" ").split(" ").filter(Boolean);
  return line.split(" ").map((text, offset) => ({
    text,
    position: (before.length + offset) / TOTAL,
  }));
});

/** A frase acende palavra por palavra com a rolagem. */
export function Manifesto() {
  return (
    <section
      aria-label="Por que o Grupinho existe"
      className="mx-auto max-w-[77.5rem] px-4 py-24 sm:px-6 sm:py-36"
    >
      <p className="light-words font-heading text-[clamp(2.25rem,6.4vw,5.5rem)] leading-[1.02] font-extrabold tracking-[-0.015em]">
        {LINES.map((line, index) => (
          <span
            key={line}
            className={cn(
              "block text-balance",
              index === LINES.length - 1 && "mt-[0.35em] text-primary-text"
            )}
          >
            {WORDS[index]?.map((word) => (
              <span
                key={word.position}
                className="light-word"
                style={{ "--word": word.position.toFixed(2) } as CSSProperties}
              >
                {`${word.text} `}
              </span>
            ))}
          </span>
        ))}
      </p>
    </section>
  );
}
