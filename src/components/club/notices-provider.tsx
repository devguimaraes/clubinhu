"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Bell } from "lucide-react";

const REFRESH_AFTER_MS = 30_000;

interface NoticesState {
  count: number;
  clear: () => void;
}

const NoticesContext = createContext<NoticesState>({
  count: 0,
  clear: () => undefined,
});

export function useNoticeCount(): number {
  return useContext(NoticesContext).count;
}

/** O layout nao renderiza de novo ao navegar, entao a contagem vem da API. */
export function NoticesProvider({
  initialCount,
  children,
}: {
  initialCount: number;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [count, setCount] = useState(initialCount);
  const checkedAtRef = useRef<number | null>(null);

  useEffect(() => {
    const now = Date.now();
    if (checkedAtRef.current === null) {
      checkedAtRef.current = now;
      return;
    }
    if (pathname === "/avisos" || now - checkedAtRef.current < REFRESH_AFTER_MS) {
      return;
    }
    checkedAtRef.current = now;
    const controller = new AbortController();
    fetch("/api/avisos", { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        if (response.ok) {
          const payload = (await response.json()) as { count: number };
          setCount(payload.count);
        }
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [pathname]);

  const value = useMemo(() => ({ count, clear: () => setCount(0) }), [count]);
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
  const count = useNoticeCount();
  return (
    <Link
      href="/avisos"
      aria-label={label(count)}
      className="relative -mr-2 flex size-11 items-center justify-center rounded-full outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring"
    >
      <Bell className="size-[1.375rem]" aria-hidden="true" />
      {count > 0 ? (
        <span className="absolute top-2 right-2 size-2.5 rounded-full border-2 border-background bg-primary" />
      ) : null}
    </Link>
  );
}

export function NoticeBadge() {
  const count = useNoticeCount();
  return count > 0 ? (
    <span className="ml-auto flex h-6 min-w-6 items-center justify-center rounded-full bg-primary px-1.5 text-[0.8125rem] font-bold text-primary-foreground tabular-nums">
      {count > 9 ? "9+" : count}
      <span className="sr-only">{count === 1 ? " novo" : " novos"}</span>
    </span>
  ) : null;
}
