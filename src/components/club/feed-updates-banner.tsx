"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface FeedUpdatesBannerProps {
  initialSinceMs?: number;
  topicSlug?: string;
}

const POLL_INTERVAL_MS = 30_000;

export function FeedUpdatesBanner({
  initialSinceMs,
  topicSlug,
}: FeedUpdatesBannerProps) {
  const router = useRouter();
  const [sinceMs, setSinceMs] = useState<number>(
    () => initialSinceMs ?? Date.now()
  );
  const [newCount, setNewCount] = useState(0);

  useEffect(() => {
    let active = true;

    async function checkUpdates() {
      if (document.visibilityState !== "visible") {
        return;
      }
      const params = new URLSearchParams({ since: String(sinceMs) });
      if (topicSlug) {
        params.set("topicSlug", topicSlug);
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
  }, [sinceMs, topicSlug]);

  if (newCount <= 0) {
    return null;
  }

  return (
    <div className="flex justify-center">
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="rounded-full bg-card shadow-sm"
        onClick={() => {
          setNewCount(0);
          setSinceMs(Date.now());
          router.refresh();
        }}
      >
        <RefreshCw className="size-3.5" aria-hidden="true" />
        <span>
          {newCount === 1
            ? "1 nova publicação na timeline"
            : `${newCount} novas publicações na timeline`}
        </span>
      </Button>
    </div>
  );
}
