"use client";

import { type PointerEvent, type RefObject, useRef } from "react";

const SLOP_PX = 4;
/** Um puxao rapido dispensa mesmo sem chegar no limite, em px por ms. */
const FLICK = 0.5;

interface Grip {
  id: number;
  startY: number;
  y: number;
  at: number;
  speed: number;
  offset: number;
}

export interface DragAwayOptions {
  /** O que anda com o dedo. Le a posicao de `--drag-y` (classe `drag-away`). */
  targetRef: RefObject<HTMLElement | null>;
  /** Quanto puxar, em px, para dispensar. */
  distance: number;
  onAway: () => void;
}

/** Puxar para baixo dispensa. Quem solta antes do limite ve voltar ao lugar. */
export function useDragAway({ targetRef, distance, onAway }: DragAwayOptions) {
  const gripRef = useRef<Grip | null>(null);

  function place(offset: string, dragging: boolean) {
    const target = targetRef.current;
    target?.style.setProperty("--drag-y", offset);
    target?.toggleAttribute("data-dragging", dragging);
  }

  function release(event: PointerEvent<HTMLElement>) {
    const grip = gripRef.current;
    if (grip?.id !== event.pointerId) {
      return;
    }
    gripRef.current = null;
    const flicked = grip.speed > FLICK && grip.offset > SLOP_PX;
    if (event.type === "pointerup" && (flicked || grip.offset > distance)) {
      place("100%", false);
      onAway();
    } else {
      place("0px", false);
    }
  }

  return {
    onPointerDown(event: PointerEvent<HTMLElement>) {
      const onControl =
        event.target instanceof Element && event.target.closest("button, a");
      if (event.button !== 0 || gripRef.current || onControl) {
        return;
      }
      event.currentTarget.setPointerCapture(event.pointerId);
      gripRef.current = {
        id: event.pointerId,
        startY: event.clientY,
        y: event.clientY,
        at: event.timeStamp,
        speed: 0,
        offset: 0,
      };
    },
    onPointerMove(event: PointerEvent<HTMLElement>) {
      const grip = gripRef.current;
      if (grip?.id !== event.pointerId) {
        return;
      }
      const elapsed = Math.max(1, event.timeStamp - grip.at);
      grip.speed = (event.clientY - grip.y) / elapsed;
      grip.y = event.clientY;
      grip.at = event.timeStamp;
      grip.offset = Math.max(0, event.clientY - grip.startY - SLOP_PX);
      place(`${grip.offset}px`, true);
    },
    onPointerUp: release,
    onPointerCancel: release,
  };
}
