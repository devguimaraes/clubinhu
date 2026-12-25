"use client";

/*
 * Mola, luz e abertura adaptadas do ProfileCard do React Bits.
 * Copyright (c) 2026 David Haz, MIT + Commons Clause.
 * Texto da licenca em THIRD_PARTY_NOTICES.md.
 */

import { type ReactNode, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

const MAX_TILT = 13;
const TAP_SLOP = 8;
const INTRO_MS = 1_400;

interface Axis {
  p: number;
  v: number;
  target: number;
}

const clamp = (value: number) => Math.min(1, Math.max(-1, value));

/**
 * Inclina o que estiver dentro na direcao do ponteiro, do dedo ou do aparelho.
 * Define `--card-spin`, `--light-x/y` (brilho) e `--look-x/y` (olhos).
 */
export function TiltCard({
  children,
  back,
  className,
}: {
  children: ReactNode;
  /** Verso. Com ele, o cartao vira com um toque. */
  back?: ReactNode;
  className?: string;
}) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const turnRef = useRef<(turned: boolean) => void>(() => undefined);
  const downRef = useRef({ x: 0, y: 0 });
  const [turned, setTurned] = useState(false);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) {
      return;
    }
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const x: Axis = { p: 0, v: 0, target: 0 };
    const y: Axis = { p: 0, v: 0, target: 0 };
    const turn: Axis = { p: 0, v: 0, target: 0 };
    const light = { p: 0, target: 0 };
    const axes = [x, y, turn];
    let raf = 0;
    let last = 0;
    let slowUntil = 0;
    let touchId: number | null = null;
    let hovering = false;

    const write = () => {
      const set = (name: string, value: string) =>
        root.style.setProperty(name, value);
      const tilt = reduced ? 0 : MAX_TILT;
      set("--card-rx", `${(-y.p * tilt).toFixed(2)}deg`);
      set("--card-ry", `${(x.p * tilt + turn.p * 180).toFixed(2)}deg`);
      set("--card-spin", `${(24 + x.p * 80 + y.p * 45 + turn.p * 90).toFixed(1)}deg`);
      set("--light-x", `${((x.p + 1) * 50).toFixed(1)}%`);
      set("--light-y", `${((y.p + 1) * 50).toFixed(1)}%`);
      set("--light", light.p.toFixed(3));
      set("--look-x", x.p.toFixed(2));
      set("--look-y", y.p.toFixed(2));
    };

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const slow = now < slowUntil;
      const steps = Math.max(1, Math.ceil(dt * 120));
      const h = dt / steps;
      for (let step = 0; step < steps; step += 1) {
        for (const axis of axes) {
          const stiffness = axis === turn ? 70 : slow ? 24 : 120;
          const damping = axis === turn ? 12 : slow ? 9 : 16;
          axis.v += (stiffness * (axis.target - axis.p) - damping * axis.v) * h;
          axis.p += axis.v * h;
        }
      }
      const tau = light.target > light.p ? 0.18 : slow ? 0.9 : 0.45;
      light.p += (light.target - light.p) * (1 - Math.exp(-dt / tau));
      const moving =
        Math.abs(light.target - light.p) > 0.002 ||
        axes.some(
          (axis) =>
            Math.abs(axis.target - axis.p) > 0.0005 || Math.abs(axis.v) > 0.0005
        );
      write();
      raf = moving ? requestAnimationFrame(frame) : 0;
    };
    const wake = () => {
      if (raf === 0) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    };
    const aim = (nx: number, ny: number, on: boolean) => {
      x.target = clamp(nx);
      y.target = clamp(ny);
      light.target = on ? 1 : 0;
      slowUntil = 0;
      wake();
    };

    turnRef.current = (next) => {
      turn.target = next ? 1 : 0;
      if (reduced) {
        turn.p = turn.target;
        write();
      } else {
        wake();
      }
    };

    const aimAt = (event: PointerEvent) => {
      const box = root.getBoundingClientRect();
      aim(
        ((event.clientX - box.left) / box.width) * 2 - 1,
        ((event.clientY - box.top) / box.height) * 2 - 1,
        true
      );
    };
    const onMove = (event: PointerEvent) => {
      if (event.pointerType === "mouse") {
        hovering = true;
        aimAt(event);
      } else if (event.pointerId === touchId) {
        aimAt(event);
      }
    };
    const onDown = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") {
        touchId = event.pointerId;
        aimAt(event);
      }
    };
    const onLeave = (event: PointerEvent) => {
      if (event.pointerType === "mouse" || event.pointerId === touchId) {
        touchId = null;
        hovering = false;
        aim(0, 0, false);
      }
    };

    // Celular: o brilho acompanha a mao. O iPhone exige um pedido de permissao
    // so para isso, entao la fica apenas o dedo.
    const Motion = window.DeviceOrientationEvent as
      | (typeof DeviceOrientationEvent & { requestPermission?: unknown })
      | undefined;
    const canSense =
      !reduced &&
      Motion !== undefined &&
      Motion.requestPermission === undefined &&
      window.matchMedia("(pointer: coarse)").matches;
    let rest: { beta: number; gamma: number } | null = null;
    const onOrientation = ({ beta, gamma }: DeviceOrientationEvent) => {
      if (beta === null || gamma === null || touchId !== null || hovering) {
        return;
      }
      rest ??= { beta, gamma };
      // A posicao de descanso segue a mao aos poucos.
      rest.beta += (beta - rest.beta) * 0.02;
      rest.gamma += (gamma - rest.gamma) * 0.02;
      aim((gamma - rest.gamma) / 24, (beta - rest.beta) / 24, true);
    };

    let introduced = reduced;
    const observer = new IntersectionObserver(
      ([entry]) => {
        const visible = entry?.isIntersecting ?? false;
        if (visible && !introduced) {
          introduced = true;
          x.p = -0.85;
          y.p = 0.5;
          light.p = 1;
          slowUntil = performance.now() + INTRO_MS;
          wake();
        }
        if (canSense) {
          window.removeEventListener("deviceorientation", onOrientation);
          if (visible) {
            window.addEventListener("deviceorientation", onOrientation);
          }
        }
      },
      { threshold: 0.4 }
    );
    observer.observe(root);

    root.addEventListener("pointermove", onMove);
    root.addEventListener("pointerdown", onDown);
    root.addEventListener("pointerup", onLeave);
    root.addEventListener("pointercancel", onLeave);
    root.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      window.removeEventListener("deviceorientation", onOrientation);
      root.removeEventListener("pointermove", onMove);
      root.removeEventListener("pointerdown", onDown);
      root.removeEventListener("pointerup", onLeave);
      root.removeEventListener("pointercancel", onLeave);
      root.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return (
    <div
      ref={rootRef}
      className={cn("relative w-full touch-pan-y [perspective:1100px]", className)}
    >
      <div className="relative [transform:rotateX(var(--card-rx,0deg))_rotateY(var(--card-ry,0deg))] [transform-style:preserve-3d]">
        <div className="backface-hidden">{children}</div>
        {back ? (
          <div
            aria-hidden="true"
            className="absolute inset-0 [transform:rotateY(180deg)] backface-hidden"
          >
            {back}
          </div>
        ) : null}
      </div>
      {back ? (
        <button
          type="button"
          aria-label="Virar a carteirinha"
          aria-pressed={turned}
          onPointerDown={(event) => {
            downRef.current = { x: event.clientX, y: event.clientY };
          }}
          onClick={(event) => {
            // Arrastar para ver o brilho nao vira o cartao. Teclado tem detail 0.
            const moved = Math.hypot(
              event.clientX - downRef.current.x,
              event.clientY - downRef.current.y
            );
            if (event.detail === 0 || moved < TAP_SLOP) {
              setTurned(!turned);
              turnRef.current(!turned);
            }
          }}
          className="absolute inset-0 cursor-pointer rounded-[7.5cqw] outline-none focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-offset-4"
        />
      ) : null}
    </div>
  );
}
