"use client";

import Link from "@/components/link";
import {
  type CSSProperties,
  type FormEvent,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { ArrowLeft, Heart, Smile, Trash2 } from "lucide-react";
import {
  deleteLiveMessageAction,
  postLiveMessageAction,
  reactToLiveAction,
} from "@/app/(club)/lives/actions";
import { Eyes } from "@/components/brand";
import { ConfirmDialog } from "@/components/club/confirm-dialog";
import { SendPlane } from "@/components/club/send-plane";
import { useToast } from "@/components/club/toast";
import { Input } from "@/components/ui/input";
import type { LiveStatus } from "@/db/constants";

/** Cada leitura e uma chamada ao Worker por pessoa na sala (ADR-0011). */
const POLL_MS = 8_000;
const FLUSH_MS = 700;
const FLOAT_MS = 1_800;
const MAX_FLOATS = 6;
const MAX_PER_FLUSH = 10;
const MESSAGE_MAX = 300;
/** Distancia do fim em que o chat ainda acompanha as mensagens novas. */
const STICK_PX = 80;

type Reaction = "laugh" | "heart";

interface RoomMessage {
  id: string;
  authorId: string;
  authorName: string;
  body: string;
}

interface RoomState {
  status: LiveStatus;
  laughCount: number;
  heartCount: number;
  messages: RoomMessage[];
}

interface FloatingEyes {
  id: number;
  reaction: Reaction;
  right: number;
  drift: number;
}

const ICON_BUTTON =
  "flex size-11 shrink-0 items-center justify-center rounded-full outline-none transition-transform hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring active:scale-90";

/** Reacoes de todo mundo viram olhos que sobem ao lado do chat. */
function useReactions(liveId: string, initial: Record<Reaction, number>) {
  const [floats, setFloats] = useState<FloatingEyes[]>([]);
  const seenRef = useRef(initial);
  const queuedRef = useRef<Record<Reaction, number>>({ laugh: 0, heart: 0 });
  const flushTimerRef = useRef<number | undefined>(undefined);
  const nextIdRef = useRef(0);

  const launch = useCallback((reaction: Reaction, amount: number) => {
    const batch = Array.from({ length: Math.min(amount, MAX_FLOATS) }, () => ({
      id: (nextIdRef.current += 1),
      reaction,
      right: Math.round(Math.random() * 60),
      drift: Math.round(Math.random() * 40 - 20),
    }));
    setFloats((current) => [...current, ...batch].slice(-MAX_FLOATS * 2));
    const ids = new Set(batch.map((item) => item.id));
    window.setTimeout(
      () => setFloats((current) => current.filter((item) => !ids.has(item.id))),
      FLOAT_MS
    );
  }, []);

  /** Mostra so o que os outros mandaram desde a ultima leitura. */
  const sync = useCallback(
    (counts: Record<Reaction, number>) => {
      for (const reaction of ["laugh", "heart"] as const) {
        const fresh = counts[reaction] - seenRef.current[reaction];
        if (fresh > 0) {
          launch(reaction, fresh);
          seenRef.current = {
            ...seenRef.current,
            [reaction]: counts[reaction],
          };
        }
      }
    },
    [launch]
  );

  function flush() {
    flushTimerRef.current = undefined;
    const queued = queuedRef.current;
    queuedRef.current = { laugh: 0, heart: 0 };
    for (const reaction of ["laugh", "heart"] as const) {
      if (queued[reaction] > 0) {
        reactToLiveAction({
          liveId,
          reaction,
          amount: Math.min(queued[reaction], MAX_PER_FLUSH),
        }).catch(() => undefined);
      }
    }
  }

  function react(reaction: Reaction) {
    launch(reaction, 1);
    seenRef.current = {
      ...seenRef.current,
      [reaction]: seenRef.current[reaction] + 1,
    };
    queuedRef.current[reaction] += 1;
    flushTimerRef.current ??= window.setTimeout(flush, FLUSH_MS);
  }

  return { floats, sync, react };
}

export function LiveRoom({
  live,
  initialRoom,
  viewer,
}: {
  live: { id: string; title: string; guestName: string; youtubeId: string };
  initialRoom: RoomState;
  viewer: { id: string; isAdmin: boolean };
}) {
  const showToast = useToast();
  const [status, setStatus] = useState(initialRoom.status);
  const [messages, setMessages] = useState(initialRoom.messages);
  const [draft, setDraft] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [isOffline, setIsOffline] = useState(false);
  const [toDelete, setToDelete] = useState<RoomMessage | null>(null);
  const logRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const stickRef = useRef(true);
  const requestRef = useRef(0);
  const { floats, sync, react } = useReactions(live.id, {
    laugh: initialRoom.laughCount,
    heart: initialRoom.heartCount,
  });
  const onAir = status === "live";

  const refresh = useCallback(async () => {
    const request = (requestRef.current += 1);
    try {
      const response = await fetch(`/api/lives/${live.id}`, {
        cache: "no-store",
      });
      if (!response.ok) {
        throw new Error("room unavailable");
      }
      const room = (await response.json()) as RoomState;
      // Uma leitura mais nova ja saiu: esta pode trazer mensagem apagada.
      if (request !== requestRef.current) {
        return;
      }
      setIsOffline(false);
      setStatus(room.status);
      setMessages(room.messages);
      sync({ laugh: room.laughCount, heart: room.heartCount });
    } catch {
      if (request === requestRef.current) {
        setIsOffline(true);
      }
    }
  }, [live.id, sync]);

  useEffect(() => {
    if (!onAir) {
      return;
    }
    const tick = () => {
      if (document.visibilityState === "visible") {
        void refresh();
      }
    };
    const timer = window.setInterval(tick, POLL_MS);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [onAir, refresh]);

  useLayoutEffect(() => {
    const log = logRef.current;
    if (log && stickRef.current) {
      log.scrollTop = log.scrollHeight;
    }
  }, [messages]);

  async function handleSend(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = draft.trim();
    if (!body || isSending) {
      return;
    }
    setIsSending(true);
    try {
      const result = await postLiveMessageAction({ liveId: live.id, body });
      if (!result.ok) {
        showToast(result.error ?? "A mensagem não saiu.", "tired");
        return;
      }
      setDraft("");
      stickRef.current = true;
      await refresh();
    } catch {
      showToast("Sem conexão. O texto continua aí.", "tired");
    } finally {
      setIsSending(false);
      inputRef.current?.focus();
    }
  }

  async function handleDelete(message: RoomMessage) {
    try {
      const result = await deleteLiveMessageAction({ messageId: message.id });
      if (!result.ok) {
        showToast(result.error ?? "Não deu para apagar.", "tired");
        return;
      }
      setMessages((current) => current.filter((item) => item.id !== message.id));
      await refresh();
    } catch {
      showToast("Sem conexão. Tente de novo.", "tired");
    }
  }

  return (
    <div className="mx-auto -my-4 flex h-[calc(100dvh-3.5rem-1px)] w-full max-w-3xl flex-col md:-my-6 md:h-dvh">
      <header className="flex shrink-0 items-center gap-1 py-2">
        <Link
          href="/lives"
          aria-label="Sair da sala"
          className={`${ICON_BUTTON} -ml-3`}
        >
          <ArrowLeft className="size-[1.375rem]" aria-hidden="true" />
        </Link>
        <div className="min-w-0 flex-1 leading-tight">
          <h1 className="truncate text-[1.0625rem] font-extrabold">
            {live.title}
          </h1>
          <p className="truncate text-sm text-muted-foreground">
            com {live.guestName}
          </p>
        </div>
        {onAir ? (
          <span className="flex shrink-0 items-center gap-2 rounded-full bg-brand-tomato py-1.5 pr-3 pl-2 text-sm font-bold text-white">
            <Eyes mood="awake" className="w-8" />
            Ao vivo
          </span>
        ) : (
          <span className="shrink-0 rounded-full bg-muted px-3 py-1.5 text-sm font-semibold">
            Gravação
          </span>
        )}
      </header>

      <div className="-mx-4 aspect-video max-h-[50dvh] shrink-0 bg-brand-ink md:mx-0 md:overflow-hidden md:rounded-2xl">
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${live.youtubeId}?playsinline=1&rel=0`}
          title={`Vídeo: ${live.title}`}
          allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
          className="size-full border-0"
        />
      </div>

      <div className="relative flex min-h-0 flex-1 flex-col">
        <div
          ref={logRef}
          role="log"
          aria-label="Chat da live"
          tabIndex={0}
          onScroll={(event) => {
            const log = event.currentTarget;
            stickRef.current =
              log.scrollHeight - log.scrollTop - log.clientHeight < STICK_PX;
          }}
          className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain rounded-sm py-3 outline-none focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-inset"
        >
          <div className="mt-auto space-y-1">
            {messages.length === 0 ? (
              <p className="py-4 text-center text-muted-foreground">
                {onAir ? "Ninguém falou nada ainda." : "O chat ficou em silêncio."}
              </p>
            ) : null}
            {messages.map((message) => {
              const canDelete =
                viewer.isAdmin || message.authorId === viewer.id;
              return (
                <div key={message.id} className="group flex items-start gap-1">
                  <p className="min-w-0 flex-1 py-1 text-[0.9375rem] leading-snug wrap-anywhere">
                    <strong>{message.authorName}</strong> {message.body}
                  </p>
                  {canDelete ? (
                    <button
                      type="button"
                      aria-label={`Apagar mensagem de ${message.authorName}`}
                      onClick={() => setToDelete(message)}
                      className="relative flex size-7 shrink-0 items-center justify-center rounded-full text-muted-foreground outline-none before:absolute before:-inset-2 hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring"
                    >
                      <Trash2 className="size-3.5" aria-hidden="true" />
                    </button>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>

        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-10 bottom-0 h-0 w-24"
        >
          {floats.map((item) => (
            <span
              key={item.id}
              className="reaction-float absolute bottom-0 w-11 text-brand-blue"
              style={
                {
                  right: item.right,
                  "--drift": `${item.drift}px`,
                } as CSSProperties
              }
            >
              <Eyes
                mood={item.reaction === "heart" ? "love" : "happy"}
                className="w-full"
              />
            </span>
          ))}
        </div>
      </div>

      <p role="status" className="text-center text-sm text-muted-foreground">
        {onAir && isOffline ? "Sem conexão. Tentando de novo." : null}
      </p>

      {onAir ? (
        <form
          onSubmit={handleSend}
          className="flex shrink-0 items-center gap-1 border-t pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))]"
        >
          <div className="relative min-w-0 flex-1">
            <Input
              ref={inputRef}
              aria-label="Mensagem"
              placeholder="Pergunta ou comenta"
              autoComplete="off"
              enterKeyHint="send"
              maxLength={MESSAGE_MAX}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              className="h-12 rounded-full pr-12 pl-4"
            />
            <button
              type="submit"
              aria-label="Enviar mensagem"
              disabled={!draft.trim() || isSending}
              className="absolute top-0.5 right-0.5 flex size-11 items-center justify-center overflow-clip rounded-full text-primary-text outline-none focus-visible:ring-[3px] focus-visible:ring-ring disabled:text-muted-foreground disabled:opacity-50"
            >
              <SendPlane sending={isSending} className="size-5" />
            </button>
          </div>
          <button
            type="button"
            aria-label="Reagir com riso"
            onClick={() => react("laugh")}
            className={ICON_BUTTON}
          >
            <Smile className="size-6" aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="Reagir com coração"
            onClick={() => react("heart")}
            className={`${ICON_BUTTON} text-primary-text`}
          >
            <Heart className="size-6 fill-current" aria-hidden="true" />
          </button>
        </form>
      ) : (
        <p className="shrink-0 border-t py-4 text-center text-sm text-muted-foreground">
          A live acabou. A gravação e a conversa ficam aqui.
        </p>
      )}

      <ConfirmDialog
        open={toDelete !== null}
        onOpenChange={(open) => {
          if (!open) {
            setToDelete(null);
          }
        }}
        description="A mensagem some para todo mundo."
        confirmLabel="Apagar"
        onConfirm={() => {
          if (toDelete) {
            void handleDelete(toDelete);
          }
        }}
        returnFocusRef={logRef}
      />
    </div>
  );
}
