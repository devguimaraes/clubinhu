"use client";

import { type CSSProperties, useEffect, useRef, useState } from "react";
import { Heart } from "lucide-react";
import { toggleLikeAction } from "@/app/(club)/actions";
import type { LikeTargetType } from "@/db/constants";
import { cn } from "@/lib/utils";

const BURST_MS = 1_100;
const SPARK_COLORS = [
  "bg-brand-tomato",
  "bg-brand-yellow",
  "bg-brand-blue",
] as const;
const SPARKS = Array.from({ length: 8 }, (_, index) => ({
  angle: `${index * 45}deg`,
  color: SPARK_COLORS[index % SPARK_COLORS.length],
}));

export interface UseLikeOptions {
  targetType: LikeTargetType;
  targetId: string;
  initialLiked: boolean;
  initialCount: number;
}

export interface LikeState {
  liked: boolean;
  count: number;
  /** Sentido da ultima mudanca feita pelo Member; nulo antes do primeiro toque. */
  direction: "up" | "down" | null;
  /** Verdadeiro enquanto a animacao da curtida esta tocando. */
  bursting: boolean;
  errorMessage: string | null;
  toggle: () => Promise<void>;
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

export interface LikeButtonProps {
  like: LikeState;
  /** Complemento do nome acessivel, por exemplo "publicação de Rita". */
  targetLabel: string;
  size?: "sm" | "default";
}

export function LikeButton({
  like,
  targetLabel,
  size = "default",
}: LikeButtonProps) {
  const { liked, count, direction, bursting, toggle } = like;

  return (
    <button
      type="button"
      onClick={() => void toggle()}
      aria-pressed={liked}
      aria-label={`Curtir ${targetLabel}, ${count} ${count === 1 ? "curtida" : "curtidas"}`}
      className={cn(
        pillClasses,
        size === "sm" && smallPillClasses,
        liked && "text-primary-text",
        bursting && "like-burst"
      )}
    >
      <span className="relative" aria-hidden="true">
        <span className="like-ring" />
        {SPARKS.map((spark) => (
          <span
            key={spark.angle}
            className={cn("like-spark", spark.color)}
            style={{ "--spark-angle": spark.angle } as CSSProperties}
          />
        ))}
        <Heart
          className={cn(
            "like-heart relative",
            size === "sm" ? "size-4" : "size-[1.125rem]",
            liked && "fill-current"
          )}
        />
      </span>
      <span className="overflow-hidden tabular-nums" aria-hidden="true">
        <span
          key={count}
          className={cn(
            "block",
            direction === "up" && "count-up",
            direction === "down" && "count-down"
          )}
        >
          {count}
        </span>
      </span>
    </button>
  );
}

/** Pilulas da linha de acoes. A area de toque passa de 44px pelo `before`. */
export const pillClasses =
  "relative inline-flex h-9 items-center gap-1.5 rounded-full bg-muted px-3 text-sm font-semibold outline-none transition-[background-color,transform,color] before:absolute before:-inset-y-1 before:inset-x-0 hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring active:scale-95";
export const smallPillClasses =
  "bg-transparent px-2 text-[0.8125rem] text-muted-foreground hover:bg-muted";
