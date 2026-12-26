"use client";

import { type CSSProperties, useEffect, useRef } from "react";
import { Logo, Mascot } from "@/components/brand";

const clamp = (value: number) => Math.max(-1, Math.min(1, value));

/** Centro de cada olho do logo e metade da distancia entre eles, em % da largura. */
const EYES = [
  { left: "6.55%", clip: "inset(0 calc(50% - 43.45cqw) 0 0)" },
  { left: "93.45%", clip: "inset(0 0 0 calc(50% - 43.45cqw))" },
] as const;

/**
 * Logo gigante com o Pauta pousado nele. Os olhos seguem o ponteiro. A largura
 * tambem respeita a altura da tela, para a chamada caber sem rolar: 18.5rem e o
 * que vem em volta, e o desenho ocupa 46% da largura em altura.
 */
export function HeroLogo() {
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    function follow(event: PointerEvent) {
      const element = ref.current;
      if (!element) {
        return;
      }
      const box = element.getBoundingClientRect();
      const x = (event.clientX - box.left - box.width / 2) / (box.width / 2);
      const y = (event.clientY - box.bottom) / window.innerHeight;
      element.style.setProperty("--look-x", clamp(x).toFixed(2));
      element.style.setProperty("--look-y", clamp(y * 2).toFixed(2));
    }
    window.addEventListener("pointermove", follow, { passive: true });
    return () => window.removeEventListener("pointermove", follow);
  }, []);

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className="w-[min(100%,max(34rem,(100svh-18.5rem)*2.17))] pt-14 sm:pt-5"
    >
      <Mascot
        name="pauta"
        className="relative z-10 -mb-[6.5%] ml-[46%] w-[min(54%,24svh)] -translate-x-1/2 sm:w-[26%]"
        decorative
      />
      <div className="@container relative">
        {EYES.map((eye) => (
          <span
            key={eye.left}
            className="rings absolute top-[48.3%] -z-10 size-[240vw] -translate-1/2 [mask-image:linear-gradient(#000_53%,transparent_62%)]"
            style={
              { left: eye.left, clipPath: eye.clip } satisfies CSSProperties
            }
          />
        ))}
        <Logo alive className="relative w-full" />
      </div>
    </div>
  );
}
