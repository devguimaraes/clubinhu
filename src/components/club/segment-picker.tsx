"use client";

import { useId } from "react";
import { SEGMENT_LABELS, type Segment, SEGMENTS } from "@/db/constants";
import { cn } from "@/lib/utils";

/** Opcao que liga e desliga com um toque. */
export const chipClasses =
  "h-11 rounded-full border border-input px-4 text-sm font-semibold transition-[background-color,transform] outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring active:scale-95 aria-pressed:border-foreground aria-pressed:bg-foreground aria-pressed:text-background";

/** Mercados que o Member atende: nenhum, um ou varios. */
export function SegmentPicker({
  value,
  onValueChange,
}: {
  value: readonly Segment[];
  onValueChange: (value: Segment[]) => void;
}) {
  const id = useId();
  return (
    <div className="space-y-2">
      <p id={id} className="text-sm font-medium">
        Segmentos que você atende (opcional)
      </p>
      <div role="group" aria-labelledby={id} className="flex flex-wrap gap-2">
        {SEGMENTS.map((segment) => {
          const picked = value.includes(segment);
          return (
            <button
              key={segment}
              type="button"
              aria-pressed={picked}
              onClick={() =>
                onValueChange(
                  picked
                    ? value.filter((item) => item !== segment)
                    : [...value, segment]
                )
              }
              className={chipClasses}
            >
              {SEGMENT_LABELS[segment]}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Um segmento so, para o post e o projeto. */
export function SegmentSelect({
  id,
  label,
  value,
  onValueChange,
  className,
}: {
  id?: string;
  /** Sem `id`, quem le a tela ouve este nome. */
  label?: string;
  value: Segment | null;
  onValueChange: (value: Segment | null) => void;
  className?: string;
}) {
  return (
    <select
      id={id}
      aria-label={label}
      value={value ?? ""}
      onChange={(event) =>
        onValueChange(
          SEGMENTS.find((segment) => segment === event.target.value) ?? null
        )
      }
      className={cn(
        "h-11 rounded-lg border border-input bg-background px-2 text-sm font-medium outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring sm:px-2.5",
        className
      )}
    >
      <option value="">Sem segmento</option>
      {SEGMENTS.map((segment) => (
        <option key={segment} value={segment}>
          {SEGMENT_LABELS[segment]}
        </option>
      ))}
    </select>
  );
}
