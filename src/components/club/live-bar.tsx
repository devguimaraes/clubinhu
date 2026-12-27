import Link from "@/components/link";
import { ChevronRight } from "lucide-react";
import { Eyes } from "@/components/brand";
import type { LiveSummary } from "@/lib/live-view";
import { cn } from "@/lib/utils";

/** Atalho para a live no ar ou a proxima da agenda. */
export function LiveBar({
  live,
  className,
}: {
  live: LiveSummary;
  className?: string;
}) {
  const onAir = live.status === "live";
  return (
    <Link
      href={onAir ? `/lives/${live.id}` : "/lives"}
      className={cn(
        "flex items-center gap-3.5 rounded-2xl bg-brand-sky p-3.5 text-brand-ink outline-none focus-visible:ring-[3px] focus-visible:ring-ring",
        className
      )}
    >
      <Eyes
        mood={onAir ? "awake" : "idle"}
        className="w-14 shrink-0 text-brand-blue"
      />
      <span className="min-w-0 flex-1 text-[0.9375rem] leading-snug">
        <span className="block font-bold">
          {onAir
            ? "Ao vivo agora"
            : live.isLate
              ? "A live ainda não começou"
              : `Live ${live.when}`}
        </span>
        <span className="line-clamp-2">{live.title}</span>
      </span>
      <ChevronRight className="size-5 shrink-0" aria-hidden="true" />
    </Link>
  );
}
