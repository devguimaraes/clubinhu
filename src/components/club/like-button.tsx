"use client";

import type { CSSProperties } from "react";
import { ArrowBigUp, Heart } from "lucide-react";
import { cn } from "@/lib/utils";

/** Tempo da animacao da curtida, com os olhos do avatar. */
export const BURST_MS = 1_100;
const SPARK_COLORS = [
  "bg-brand-tomato",
  "bg-brand-yellow",
  "bg-brand-blue",
] as const;
const SPARKS = Array.from({ length: 8 }, (_, index) => ({
  angle: `${index * 45}deg`,
  color: SPARK_COLORS[index % SPARK_COLORS.length],
}));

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

export interface LikeButtonProps {
  /** Sem total, na demonstracao da landing. */
  like: Omit<LikeState, "count"> & { count: number | null };
  /** Complemento do nome acessivel, por exemplo "post de Rita". */
  targetLabel: string;
  size?: "sm" | "default";
  /** Em um projeto, a curtida vale como voto. Em fila apertada, so o icone. */
  vote?: "icon" | "text";
}

const votesUnit = (count: number) => (count === 1 ? "voto" : "votos");
const likesUnit = (count: number) => (count === 1 ? "curtida" : "curtidas");
const votesLabel = (count: number) => `${count} ${votesUnit(count)}`;

export function LikeButton({
  like,
  targetLabel,
  size = "default",
  vote,
}: LikeButtonProps) {
  const { liked, count, direction, bursting, toggle } = like;
  const Icon = vote ? ArrowBigUp : Heart;

  return (
    <button
      type="button"
      onClick={() => void toggle()}
      aria-pressed={liked}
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
        <Icon
          className={cn(
            "like-heart relative",
            size === "sm" ? "size-4" : "size-[1.125rem]",
            vote && "size-5",
            liked && "fill-current",
            !liked && direction === "down" && "like-off"
          )}
        />
      </span>
      {vote === "text" ? (liked ? "Votado" : "Votar") : null}
      {/* Nome em texto, e nao em aria-label, para conter o que se ve. */}
      <span className="sr-only">
        {vote === "text" ? "em" : vote ? "Votar em" : "Curtir"} {targetLabel},
      </span>
      {count === null ? null : (
        <>
          <span className="overflow-hidden tabular-nums">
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
          <span className="sr-only">
            {vote ? votesUnit(count) : likesUnit(count)}
          </span>
        </>
      )}
    </button>
  );
}

/** No proprio projeto nao ha o que apertar: so o total. */
export function VoteCount({
  count,
  iconOnly = false,
}: {
  count: number;
  iconOnly?: boolean;
}) {
  return (
    <span className="inline-flex h-9 shrink-0 items-center gap-1.5 text-sm font-semibold tabular-nums">
      <ArrowBigUp className="size-5" aria-hidden="true" />
      {iconOnly ? (
        <>
          <span aria-hidden="true">{count}</span>
          <span className="sr-only">{votesLabel(count)}</span>
        </>
      ) : (
        votesLabel(count)
      )}
    </span>
  );
}

/** Pilulas da linha de acoes. A area de toque passa de 44px pelo `before`. */
export const pillClasses =
  "relative inline-flex h-9 items-center gap-1.5 rounded-full bg-muted px-3 text-sm font-semibold outline-none transition-[background-color,transform,color] before:absolute before:-inset-y-1 before:inset-x-0 hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring active:scale-95";
export const smallPillClasses =
  "bg-transparent px-2 text-[0.8125rem] text-muted-foreground hover:bg-muted";
