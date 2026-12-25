"use client";

import { useEffect, useRef } from "react";
import { CARD_HEIGHT, CARD_SECONDS, CARD_WIDTH, type ShareCard } from "./card";

const PREVIEW_WIDTH = 432;
const SCALE = PREVIEW_WIDTH / CARD_WIDTH;

/** Mesmo desenho do video, em tamanho menor. So o card escolhido se mexe. */
export function CardPreview({
  card,
  playing,
}: {
  card: ShareCard;
  playing: boolean;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const context = ref.current?.getContext("2d");
    if (!context) {
      return;
    }
    const paint = (seconds: number) => {
      context.setTransform(SCALE, 0, 0, SCALE, 0, 0);
      card.draw(context, seconds);
    };
    const still =
      !playing ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (still) {
      paint(card.stillAt);
      return;
    }
    let frame = 0;
    let start: number | undefined;
    const tick = (now: number) => {
      start ??= now;
      paint(((now - start) / 1000) % CARD_SECONDS);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [card, playing]);

  return (
    <canvas
      ref={ref}
      width={PREVIEW_WIDTH}
      height={CARD_HEIGHT * SCALE}
      aria-hidden="true"
      className="block aspect-[9/16] w-full"
    />
  );
}
