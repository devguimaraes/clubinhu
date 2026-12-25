"use client";

import { type CSSProperties, useEffect, useRef } from "react";
import { Logo, Mascot } from "@/components/brand";

const clamp = (value: number) => Math.max(-1, Math.min(1, value));

/** Centro de cada olho do logo e metade da distancia entre eles, em % da largura. */
const EYES = [
  { left: "6.55%", clip: "inset(0 calc(50% - 43.45cqw) 0 0)" },
  { left: "93.45%", clip: "inset(0 0 0 calc(50% - 43.45cqw))" },
] as const;

/** Logo gigante com o Pauta pousado nele. Os olhos seguem o ponteiro. */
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
      className="@container relative mt-[min(23vw,17.5rem)]"
    >
      {EYES.map((eye) => (
        <span
          key={eye.left}
          className="rings absolute top-[48.3%] -z-10 size-[240vw] -translate-1/2 [mask-image:linear-gradient(#000_53%,transparent_62%)]"
          style={
            { left: eye.left, clipPath: eye.clip } satisfies CSSProperties
          }
        />
      ))}
      <div className="absolute bottom-[71.6%] left-[29.7%] w-[32.6%]">
        <Mascot name="pauta" className="w-full" decorative />
      </div>
      <Logo alive className="relative w-full" />
    </div>
  );
}
