"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Eyes } from "@/components/brand";
import type { Segment } from "@/db/constants";

export interface FeedUpdatesBannerProps {
  initialSinceMs?: number;
  topicSlug?: string;
  segment?: Segment;
}

const POLL_INTERVAL_MS = 60_000;

export function FeedUpdatesBanner({
  initialSinceMs,
  topicSlug,
  segment,
}: FeedUpdatesBannerProps) {
  const router = useRouter();
  const [sinceMs, setSinceMs] = useState<number>(
    () => initialSinceMs ?? Date.now()
  );
  const [newCount, setNewCount] = useState(0);

  const hasNew = newCount > 0;

  useEffect(() => {
    // Com o botao na tela, nao precisa perguntar de novo.
    if (hasNew) {
      return;
    }
    let active = true;

    async function checkUpdates() {
      if (document.visibilityState !== "visible") {
        return;
      }
      const params = new URLSearchParams({ since: String(sinceMs) });
      if (topicSlug) {
        params.set("topicSlug", topicSlug);
      }
      if (segment) {
        params.set("segment", segment);
      }
      try {
        const response = await fetch(`/api/feed/updates?${params.toString()}`, {
          cache: "no-store",
        });
        if (!response.ok || !active) {
          return;
        }
        const payload = (await response.json()) as { count?: number };
        if (typeof payload.count === "number" && payload.count > 0 && active) {
          setNewCount(payload.count);
        }
      } catch {
        // Falha silenciosa no polling leve de atualizacoes.
      }
    }

    const timer = window.setInterval(checkUpdates, POLL_INTERVAL_MS);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [hasNew, sinceMs, topicSlug, segment]);

  if (newCount <= 0) {
    return null;
  }

  return (
    <div className="pointer-events-none sticky top-28 z-20 flex h-0 justify-center md:top-14">
      <button
        type="button"
        className="drop-in pointer-events-auto flex h-11 shrink-0 items-center gap-2.5 rounded-full bg-foreground pr-5 pl-3 text-sm font-bold whitespace-nowrap text-background shadow-lg outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
        onClick={() => {
          setNewCount(0);
          setSinceMs(Date.now());
          window.scrollTo({ top: 0 });
          router.refresh();
        }}
      >
        <Eyes mood="awake" className="w-9 text-brand-blue" />
        {newCount === 1 ? "1 post novo" : `${newCount} posts novos`}
      </button>
    </div>
  );
}
