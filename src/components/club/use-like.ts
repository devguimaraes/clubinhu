"use client";

import { useEffect, useRef, useState } from "react";
import { toggleLikeAction } from "@/app/(club)/actions";
import type { LikeTargetType } from "@/db/constants";
import { BURST_MS, type LikeState } from "./like-button";

export interface UseLikeOptions {
  targetType: LikeTargetType;
  targetId: string;
  initialLiked: boolean;
  initialCount: number;
}

/** Curtida otimista: responde na hora e desfaz se o servidor recusar. */
export function useLike({
  targetType,
  targetId,
  initialLiked,
  initialCount,
}: UseLikeOptions): LikeState {
  const [liked, setLiked] = useState(initialLiked);
  const [count, setCount] = useState(initialCount);
  const [direction, setDirection] = useState<LikeState["direction"]>(null);
  const [bursting, setBursting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const pendingRef = useRef(false);
  const burstTimerRef = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(burstTimerRef.current), []);

  async function toggle() {
    if (pendingRef.current) {
      return;
    }
    pendingRef.current = true;
    setErrorMessage(null);

    const nextLiked = !liked;
    setLiked(nextLiked);
    setCount(Math.max(0, count + (nextLiked ? 1 : -1)));
    setDirection(nextLiked ? "up" : "down");
    setBursting(nextLiked);
    window.clearTimeout(burstTimerRef.current);
    if (nextLiked) {
      burstTimerRef.current = window.setTimeout(
        () => setBursting(false),
        BURST_MS
      );
    }

    const revert = (message: string) => {
      setLiked(liked);
      setCount(count);
      setBursting(false);
      setErrorMessage(message);
    };

    try {
      const result = await toggleLikeAction({ targetType, targetId });
      if (!result.ok || !result.data) {
        revert(result.error ?? "Não foi possível curtir.");
        return;
      }
      setLiked(result.data.liked);
      setCount(result.data.likeCount);
    } catch {
      revert("Sem conexão. A curtida não foi salva.");
    } finally {
      pendingRef.current = false;
    }
  }

  return { liked, count, direction, bursting, errorMessage, toggle };
}
