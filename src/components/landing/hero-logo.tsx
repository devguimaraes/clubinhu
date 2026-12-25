"use client";

import { useEffect, useRef } from "react";
import { Logo, Mascot } from "@/components/brand";

const clamp = (value: number) => Math.max(-1, Math.min(1, value));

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
    <div ref={ref} aria-hidden="true" className="relative mt-[min(27vw,21rem)]">
      <div className="absolute bottom-[71.6%] left-[29.7%] w-[32.6%]">
        <Mascot name="pauta" className="w-full" decorative />
      </div>
      <Logo alive className="relative w-full" />
    </div>
  );
}
