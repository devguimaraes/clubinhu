"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

const RIMS = ["blue", "sky", "yellow", "coral", "lilac", "mint"] as const;
const BLINK_MS = 170;
/** Raio em volta do ponteiro em que os olhos arregalam. */
const STARTLE = 230;

interface Pair {
  x: number;
  y: number;
  r: number;
  rim: string;
  /** Abertura no repouso. */
  open: number;
  speed: number;
  lookX: number;
  lookY: number;
  wide: number;
  blinkAt: number;
}

/** Sorteio estavel: a plateia e a mesma a cada desenho. */
function noise(seed: number): number {
  const value = Math.sin(seed * 127.1 + 311.7) * 43_758.5453;
  return value - Math.floor(value);
}

/**
 * Plateia de olhos que encara o ponteiro. Sem ponteiro, encara o conteudo.
 * Ocupa o elemento pai e deixa livre a area do irmao com `data-eye-gap`.
 */
export function EyeField({ className }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    const parent = canvas?.parentElement;
    const context = canvas?.getContext("2d");
    if (!canvas || !parent || !context) {
      return;
    }
    const styles = getComputedStyle(document.documentElement);
    const color = (name: string) =>
      styles.getPropertyValue(`--brand-${name}`).trim();
    const ink = color("ink");
    const tomato = color("tomato");
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let pairs: Pair[] = [];
    let width = 0;
    let height = 0;
    let target: { x: number; y: number } | null = null;
    let gap = { x: 0, y: 0 };
    let raf = 0;

    function layout() {
      if (!canvas || !parent || !context) {
        return;
      }
      width = parent.clientWidth;
      height = parent.clientHeight;
      const density = Math.min(2, window.devicePixelRatio);
      canvas.width = width * density;
      canvas.height = height * density;
      context.setTransform(density, 0, 0, density, 0, 0);

      const origin = parent.getBoundingClientRect();
      const holes = [...parent.querySelectorAll("[data-eye-gap]")].map((node) => {
        const box = node.getBoundingClientRect();
        return {
          left: box.left - origin.left,
          right: box.right - origin.left,
          top: box.top - origin.top,
          bottom: box.bottom - origin.top,
        };
      });
      const main = holes[0];
      gap = main
        ? { x: (main.left + main.right) / 2, y: (main.top + main.bottom) / 2 }
        : { x: width / 2, y: height / 2 };

      const cell = width < 700 ? 84 : 128;
      const row = cell * 0.62;
      const columns = Math.ceil(width / cell) + 1;
      const rows = Math.ceil(height / row) + 1;
      pairs = [];
      for (let j = 0; j < rows; j += 1) {
        for (let i = 0; i < columns; i += 1) {
          const seed = j * 57 + i;
          const r = cell * (0.13 + noise(seed) * 0.07);
          const x = (i + (j % 2) / 2) * cell + (noise(seed + 9) - 0.5) * 14;
          const y = j * row + (noise(seed + 5) - 0.5) * 12;
          const reach = r * 2.2;
          const covered = holes.some(
            (hole) =>
              x + reach > hole.left &&
              x - reach < hole.right &&
              y + r > hole.top &&
              y - r < hole.bottom
          );
          if (!covered) {
            pairs.push({
              x,
              y,
              r,
              rim: color(RIMS[Math.floor(noise(seed + 3) * RIMS.length)] ?? "blue"),
              open: 0.42 + noise(seed + 7) * 0.34,
              speed: 0.06 + noise(seed + 11) * 0.12,
              lookX: 0,
              lookY: 0,
              wide: 0,
              blinkAt: performance.now() + noise(seed + 13) * 9_000,
            });
          }
        }
      }
    }

    function draw(pair: Pair, now: number) {
      if (!context) {
        return;
      }
      const inner = pair.r * 0.78;
      const blink = Math.max(
        0,
        1 - Math.abs(now - pair.blinkAt - BLINK_MS / 2) / (BLINK_MS / 2)
      );
      const open = (pair.open + (1 - pair.open) * pair.wide) * (1 - blink);
      const pupil = inner * (0.5 - 0.14 * pair.wide);
      for (const side of [-1, 1]) {
        const x = pair.x + side * pair.r * 1.04;
        context.fillStyle = pair.rim;
        context.beginPath();
        context.arc(x, pair.y, pair.r, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = "#ffffff";
        context.beginPath();
        context.arc(x, pair.y, inner, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = ink;
        context.beginPath();
        context.arc(
          x + pair.lookX * (inner - pupil),
          pair.y + pair.lookY * (inner - pupil),
          pupil,
          0,
          Math.PI * 2
        );
        context.fill();
        if (open < 0.98) {
          // Palpebra: o segmento do circulo acima da linha do olhar.
          const edge = Math.asin(Math.max(-1, Math.min(1, 1 - 2 * open)));
          context.fillStyle = tomato;
          context.beginPath();
          context.arc(x, pair.y, inner, Math.PI - edge, Math.PI * 2 + edge);
          context.fill();
        }
      }
    }

    function frame(now: number) {
      raf = still ? 0 : requestAnimationFrame(frame);
      const aim = target ?? gap;
      let changed = false;
      for (const pair of pairs) {
        const dx = aim.x - pair.x;
        const dy = aim.y - pair.y;
        const distance = Math.hypot(dx, dy) || 1;
        const pull = Math.min(1, distance / (pair.r * 3));
        const goals = {
          lookX: (dx / distance) * pull,
          lookY: (dy / distance) * pull,
          wide: target ? Math.max(0, 1 - distance / STARTLE) : 0,
        };
        for (const key of ["lookX", "lookY", "wide"] as const) {
          const step = (goals[key] - pair[key]) * (still ? 1 : pair.speed);
          pair[key] += step;
          changed ||= Math.abs(step) > 0.0008;
        }
        if (now > pair.blinkAt + BLINK_MS) {
          pair.blinkAt = now + 2_500 + Math.random() * 7_000;
          changed = true;
        }
        changed ||= now > pair.blinkAt;
      }
      if (changed || still) {
        context?.clearRect(0, 0, width, height);
        pairs.forEach((pair) => draw(pair, now));
      }
    }

    function follow(event: PointerEvent) {
      const box = canvas?.getBoundingClientRect();
      if (box) {
        target = { x: event.clientX - box.left, y: event.clientY - box.top };
      }
    }

    const resize = new ResizeObserver(() => {
      layout();
      if (still) {
        frame(0);
      }
    });
    resize.observe(parent);
    // So trabalha enquanto a plateia esta na tela.
    const visibility = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(raf);
      raf = 0;
      if (entry?.isIntersecting && !still) {
        raf = requestAnimationFrame(frame);
      }
    });
    visibility.observe(canvas);
    if (!still) {
      window.addEventListener("pointermove", follow, { passive: true });
      window.addEventListener("pointerdown", follow, { passive: true });
    }
    return () => {
      cancelAnimationFrame(raf);
      resize.disconnect();
      visibility.disconnect();
      window.removeEventListener("pointermove", follow);
      window.removeEventListener("pointerdown", follow);
    };
  }, []);

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className={cn("pointer-events-none absolute inset-0 size-full", className)}
    />
  );
}
