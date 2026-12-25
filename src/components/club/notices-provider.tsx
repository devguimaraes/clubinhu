"use client";

import Link from "@/components/link";
import { usePathname } from "next/navigation";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Bell } from "lucide-react";
import { cn } from "@/lib/utils";
import { useToast } from "./toast";

const REFRESH_AFTER_MS = 30_000;
const POLL_MS = 60_000;

interface NoticesState {
  count: number;
  /** Quantas vezes chegou coisa nova com a tela aberta. */
  arrivals: number;
  clear: () => void;
}

const NoticesContext = createContext<NoticesState>({
  count: 0,
  arrivals: 0,
  clear: () => undefined,
});

/** O layout nao renderiza de novo ao navegar, entao a contagem vem da API. */
export function NoticesProvider({
  initialCount,
  children,
}: {
  initialCount: number;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const showToast = useToast();
  const [count, setCount] = useState(initialCount);
  const [arrivals, setArrivals] = useState(0);
  const countRef = useRef(initialCount);
  const checkedAtRef = useRef<number | null>(null);

  const update = useCallback((next: number) => {
    countRef.current = next;
    setCount(next);
  }, []);
  const clear = useCallback(() => update(0), [update]);

  // Confere ao navegar, ao voltar para a aba e a cada minuto com ela visivel.
  useEffect(() => {
    checkedAtRef.current ??= Date.now();
    if (pathname === "/avisos") {
      return;
    }
    const controller = new AbortController();

    async function check() {
      const now = Date.now();
      if (
        document.visibilityState !== "visible" ||
        now - (checkedAtRef.current ?? 0) < REFRESH_AFTER_MS
      ) {
        return;
      }
      checkedAtRef.current = now;
      try {
        const response = await fetch("/api/avisos", {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!response.ok) {
          return;
        }
        const payload = (await response.json()) as { count: number };
        if (payload.count > countRef.current) {
          setArrivals((previous) => previous + 1);
          showToast(
            payload.count === 1
              ? "Você tem 1 aviso novo."
              : `Você tem ${payload.count} avisos novos.`,
            "awake"
          );
        }
        update(payload.count);
      } catch {
        // Sem conexao: tenta de novo na proxima vez.
      }
    }

    const onVisible = () => void check();
    void check();
    const timer = window.setInterval(onVisible, POLL_MS);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [pathname, showToast, update]);

  const value = useMemo(
    () => ({ count, arrivals, clear }),
    [count, arrivals, clear]
  );
  return <NoticesContext value={value}>{children}</NoticesContext>;
}

/** Abrir a pagina ja conta como ler. */
export function MarkNoticesSeen({ until }: { until: number }) {
  const { clear } = useContext(NoticesContext);
  const doneRef = useRef<number | null>(null);

  useEffect(() => {
    if (doneRef.current === until) {
      return;
    }
    doneRef.current = until;
    fetch("/api/avisos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ until }),
    })
      .then((response) => {
        if (response.ok) {
          clear();
        }
      })
      .catch(() => undefined);
  }, [until, clear]);

  return null;
}

const label = (count: number) =>
  count === 0 ? "Avisos" : `Avisos, ${count} ${count === 1 ? "novo" : "novos"}`;

export function NoticeBell() {
  const { count, arrivals } = useContext(NoticesContext);
  return (
    <Link
      href="/avisos"
      aria-label={label(count)}
      className="relative -mr-2 flex size-11 items-center justify-center rounded-full outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring"
    >
      <Bell
        key={arrivals}
        className={cn("size-[1.375rem]", arrivals > 0 && "bell-ring")}
        aria-hidden="true"
      />
      {count > 0 ? (
        <span className="absolute top-2 right-2 size-2.5 rounded-full border-2 border-background bg-primary" />
      ) : null}
    </Link>
  );
}

export function NoticeBadge() {
  const { count, arrivals } = useContext(NoticesContext);
  return count > 0 ? (
    <span
      key={arrivals}
      className={cn(
        "ml-auto flex h-6 min-w-6 items-center justify-center rounded-full bg-primary px-1.5 text-[0.8125rem] font-bold text-primary-foreground tabular-nums",
        arrivals > 0 && "save-pop"
      )}
    >
      {count > 9 ? "9+" : count}
      <span className="sr-only">{count === 1 ? " novo" : " novos"}</span>
    </span>
  ) : null;
}
