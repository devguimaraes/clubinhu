"use client";

import Link from "@/components/link";
import { usePathname, useRouter } from "next/navigation";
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
import { Bell, type LucideIcon, Mail } from "lucide-react";
import { cn } from "@/lib/utils";
import type { UnreadMessages } from "@/modules/messages";
import { useToast } from "./toast";

const REFRESH_AFTER_MS = 30_000;
const POLL_MS = 60_000;

const NOTICES_PATH = "/avisos";
const MESSAGES_PATH = "/mensagens";

interface NoticesState {
  count: number;
  /** Quantas vezes chegou coisa nova com a tela aberta. */
  arrivals: number;
  clear: () => void;
  messages: UnreadMessages;
  messageArrivals: number;
  setMessages: (messages: UnreadMessages) => void;
}

const NO_MESSAGES: UnreadMessages = { count: 0, from: null, lastAt: null };

const NoticesContext = createContext<NoticesState>({
  count: 0,
  arrivals: 0,
  clear: () => undefined,
  messages: NO_MESSAGES,
  messageArrivals: 0,
  setMessages: () => undefined,
});

/**
 * Avisos e mensagens por ler. O layout nao renderiza de novo ao navegar, entao
 * as duas contagens vem da API, numa chamada so.
 */
export function NoticesProvider({
  initialCount,
  initialMessages,
  children,
}: {
  initialCount: number;
  initialMessages: UnreadMessages;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const showToast = useToast();
  const [count, setCount] = useState(initialCount);
  const [arrivals, setArrivals] = useState(0);
  const [messages, setMessagesState] = useState(initialMessages);
  const [messageArrivals, setMessageArrivals] = useState(0);
  const countRef = useRef(initialCount);
  const messagesRef = useRef(initialMessages);
  const checkedAtRef = useRef<number | null>(null);

  const update = useCallback((next: number) => {
    countRef.current = next;
    setCount(next);
  }, []);
  const clear = useCallback(() => update(0), [update]);
  const setMessages = useCallback((next: UnreadMessages) => {
    messagesRef.current = next;
    setMessagesState(next);
  }, []);

  // Confere ao navegar, ao voltar para a aba e a cada minuto com ela visivel.
  useEffect(() => {
    checkedAtRef.current ??= Date.now();
    const controller = new AbortController();

    function receiveNotices(next: number): boolean {
      const arrived = next > countRef.current;
      update(next);
      if (arrived) {
        setArrivals((previous) => previous + 1);
        showToast(
          next === 1
            ? "Você tem 1 aviso novo."
            : `Você tem ${next} avisos novos.`,
          "awake"
        );
      }
      return arrived;
    }

    function receiveMessages(next: UnreadMessages, quiet: boolean) {
      const arrived = (next.lastAt ?? 0) > (messagesRef.current.lastAt ?? 0);
      setMessages(next);
      if (arrived) {
        setMessageArrivals((previous) => previous + 1);
        if (!quiet) {
          showToast(`${next.from} mandou mensagem.`, "awake");
        }
      }
    }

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
        const payload = (await response.json()) as {
          count: number;
          messages: UnreadMessages;
        };
        // Na pagina de avisos eles ja estao a vista. Um balao de cada vez.
        const announced =
          pathname !== NOTICES_PATH && receiveNotices(payload.count);
        receiveMessages(
          payload.messages,
          announced || pathname.startsWith(MESSAGES_PATH)
        );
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
  }, [pathname, setMessages, showToast, update]);

  const value = useMemo(
    () => ({ count, arrivals, clear, messages, messageArrivals, setMessages }),
    [count, arrivals, clear, messages, messageArrivals, setMessages]
  );
  return <NoticesContext value={value}>{children}</NoticesContext>;
}

/** Quem le uma conversa avisa o menu do que ainda falta. */
export function useSetUnreadMessages(): NoticesState["setMessages"] {
  return useContext(NoticesContext).setMessages;
}

/** Chegou mensagem com a lista de conversas aberta: ela se refaz. */
export function RefreshOnMessage() {
  const router = useRouter();
  const { messageArrivals } = useContext(NoticesContext);
  const seenRef = useRef(messageArrivals);

  useEffect(() => {
    if (seenRef.current !== messageArrivals) {
      seenRef.current = messageArrivals;
      router.refresh();
    }
  }, [messageArrivals, router]);

  return null;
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

const countLabel = (
  name: string,
  count: number,
  [one, many]: readonly [string, string]
) => (count === 0 ? name : `${name}, ${count} ${count === 1 ? one : many}`);

const NEW_NOTICES = ["novo", "novos"] as const;
const UNREAD_CONVERSATIONS = [
  "conversa não lida",
  "conversas não lidas",
] as const;

/** Icone do topo no celular, com um ponto quando ha novidade. */
function HeaderLink({
  href,
  label,
  icon: Icon,
  hasNews,
  arrivals,
  arrivalClass,
}: {
  href: string;
  label: string;
  icon: LucideIcon;
  hasNews: boolean;
  arrivals: number;
  arrivalClass: string;
}) {
  return (
    <Link
      href={href}
      aria-label={label}
      className="relative flex size-11 items-center justify-center rounded-full outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring"
    >
      <Icon
        key={arrivals}
        className={cn("size-[1.375rem]", arrivals > 0 && arrivalClass)}
        aria-hidden="true"
      />
      {hasNews ? (
        <span className="absolute top-2 right-2 size-2.5 rounded-full border-2 border-background bg-primary" />
      ) : null}
    </Link>
  );
}

export function HeaderInbox() {
  const { count, arrivals, messages, messageArrivals } =
    useContext(NoticesContext);
  return (
    <div className="-mr-2 flex">
      <HeaderLink
        href={MESSAGES_PATH}
        label={countLabel("Mensagens", messages.count, UNREAD_CONVERSATIONS)}
        icon={Mail}
        hasNews={messages.count > 0}
        arrivals={messageArrivals}
        arrivalClass="save-pop"
      />
      <HeaderLink
        href={NOTICES_PATH}
        label={countLabel("Avisos", count, NEW_NOTICES)}
        icon={Bell}
        hasNews={count > 0}
        arrivals={arrivals}
        arrivalClass="bell-ring"
      />
    </div>
  );
}

function CountBadge({
  count,
  arrivals,
  words: [one, many],
}: {
  count: number;
  arrivals: number;
  words: readonly [string, string];
}) {
  return count > 0 ? (
    <span
      key={arrivals}
      className={cn(
        "ml-auto flex h-6 min-w-6 items-center justify-center rounded-full bg-primary px-1.5 text-[0.8125rem] font-bold text-primary-foreground tabular-nums",
        arrivals > 0 && "save-pop"
      )}
    >
      {count > 9 ? "9+" : count}
      <span className="sr-only"> {count === 1 ? one : many}</span>
    </span>
  ) : null;
}

export function NoticeBadge() {
  const { count, arrivals } = useContext(NoticesContext);
  return <CountBadge count={count} arrivals={arrivals} words={NEW_NOTICES} />;
}

export function MessageBadge() {
  const { messages, messageArrivals } = useContext(NoticesContext);
  return (
    <CountBadge
      count={messages.count}
      arrivals={messageArrivals}
      words={UNREAD_CONVERSATIONS}
    />
  );
}
