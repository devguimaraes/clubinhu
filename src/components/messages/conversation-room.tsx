"use client";

import {
  Fragment,
  type RefObject,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { ArrowLeft, Ban, Ellipsis, Loader2 } from "lucide-react";
import {
  deleteMessageAction,
  setMemberBlockedAction,
} from "@/app/(club)/mensagens/actions";
import { ConfirmDialog } from "@/components/club/confirm-dialog";
import { MemberAvatar } from "@/components/club/member-avatar";
import { useSetUnreadMessages } from "@/components/club/notices-provider";
import { ReportInline } from "@/components/club/report-inline";
import { useToast } from "@/components/club/toast";
import Link from "@/components/link";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  type ClientMessage,
  type ClientRoom,
  mergeWindow,
} from "@/lib/message-view";
import type { ClientProfileView } from "@/lib/presentation";
import { formatDay } from "@/lib/relative-time";
import type { UnreadMessages } from "@/modules/messages";
import { MessageBubble } from "./message-bubble";
import { MessageComposer } from "./message-composer";

/** Cada leitura e uma chamada ao Worker (ADR-0015). */
const ACTIVE_POLL_MS = 5_000;
/** Conversa parada, com a aba aberta, pergunta bem menos. */
const IDLE_POLL_MS = 30_000;
const IDLE_AFTER_MS = 120_000;
/** Mensagens seguidas da mesma pessoa formam um bloco so. */
const GROUP_MS = 5 * 60_000;

const ICON_BUTTON =
  "flex size-11 shrink-0 items-center justify-center rounded-full outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring";

const isVisible = () => document.visibilityState === "visible";

function sameGroup(a: ClientMessage, b: ClientMessage): boolean {
  return (
    a.isOwn === b.isOwn && Date.parse(b.at) - Date.parse(a.at) < GROUP_MS
  );
}

export function ConversationRoom({
  member,
  initialRoom,
}: {
  member: ClientProfileView;
  initialRoom: ClientRoom;
}) {
  const showToast = useToast();
  const setUnread = useSetUnreadMessages();
  const [room, setRoom] = useState(initialRoom);
  const [isOffline, setIsOffline] = useState(false);
  const [isLoadingOlder, setIsLoadingOlder] = useState(false);
  const [toDelete, setToDelete] = useState<ClientMessage | null>(null);
  const [confirmBlock, setConfirmBlock] = useState(false);
  const [reportingId, setReportingId] = useState<string | null>(null);
  const logRef = useRef<HTMLDivElement | null>(null);
  const menuRef = useRef<HTMLButtonElement | null>(null);
  const deleteTriggerRef = useRef<HTMLElement | null>(null);
  const revisionRef = useRef(initialRoom.revision);
  const requestRef = useRef(0);
  const activeAtRef = useRef(0);
  const { messages, hasOlder, blockedByMe, canWrite } = room;
  const roomUrl = `/api/mensagens/${encodeURIComponent(member.userId)}`;
  const name = member.displayName;

  const refresh = useCallback(
    async (force = false) => {
      const request = (requestRef.current += 1);
      try {
        const response = await fetch(
          force ? roomUrl : `${roomUrl}?desde=${revisionRef.current}`,
          { cache: "no-store" }
        );
        if (!response.ok) {
          throw new Error("conversation unavailable");
        }
        const latest =
          response.status === 204
            ? null
            : ((await response.json()) as ClientRoom);
        // Uma leitura mais nova ja saiu: esta pode trazer mensagem apagada.
        if (request !== requestRef.current) {
          return;
        }
        setIsOffline(false);
        if (latest) {
          revisionRef.current = latest.revision;
          activeAtRef.current = Date.now();
          setRoom((current) => {
            const merged = mergeWindow(current.messages, latest);
            return {
              ...latest,
              messages: merged,
              // O que ja foi carregado para tras decide se ainda ha mais.
              hasOlder:
                merged.length > latest.messages.length
                  ? current.hasOlder
                  : latest.hasOlder,
            };
          });
        }
      } catch {
        if (request === requestRef.current) {
          setIsOffline(true);
        }
      }
    },
    [roomUrl]
  );

  useEffect(() => {
    let timer: number | undefined;
    let stopped = false;
    activeAtRef.current = Date.now();

    function schedule() {
      const isActive = Date.now() - activeAtRef.current < IDLE_AFTER_MS;
      timer = window.setTimeout(
        run,
        isActive ? ACTIVE_POLL_MS : IDLE_POLL_MS
      );
    }
    async function run() {
      if (isVisible()) {
        await refresh();
      }
      if (!stopped) {
        schedule();
      }
    }
    function onVisible() {
      if (isVisible()) {
        activeAtRef.current = Date.now();
        window.clearTimeout(timer);
        void run();
      }
    }

    schedule();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh]);

  // Ver a mensagem ja conta como ler. Numa aba de fundo, espera ela abrir.
  const lastReceivedAt = messages.filter((item) => !item.isOwn).at(-1)?.at;
  useEffect(() => {
    if (!lastReceivedAt) {
      return;
    }
    const until = Date.parse(lastReceivedAt);
    async function markSeen() {
      if (!isVisible()) {
        return;
      }
      document.removeEventListener("visibilitychange", markSeen);
      try {
        const response = await fetch(roomUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ until }),
        });
        if (response.ok) {
          setUnread((await response.json()) as UnreadMessages);
        }
      } catch {
        // Segue como nao lida: a proxima mensagem ou visita resolve.
      }
    }
    document.addEventListener("visibilitychange", markSeen);
    void markSeen();
    return () => document.removeEventListener("visibilitychange", markSeen);
  }, [lastReceivedAt, roomUrl, setUnread]);

  function handleSent(message: ClientMessage) {
    activeAtRef.current = Date.now();
    setRoom((current) => ({
      ...current,
      messages: [
        ...current.messages.filter((item) => item.id !== message.id),
        message,
      ],
    }));
    // A lista cresce de baixo para cima: zero e o fim da conversa.
    logRef.current?.scrollTo({ top: 0 });
    void refresh();
  }

  async function handleOlder() {
    const [first] = messages;
    if (!first || isLoadingOlder) {
      return;
    }
    setIsLoadingOlder(true);
    try {
      const response = await fetch(
        `${roomUrl}?antes=${Date.parse(first.at)}&id=${encodeURIComponent(first.id)}`,
        { cache: "no-store" }
      );
      if (!response.ok) {
        throw new Error("older messages unavailable");
      }
      const older = (await response.json()) as Pick<
        ClientRoom,
        "messages" | "hasOlder"
      >;
      setRoom((current) => ({
        ...current,
        messages: [...older.messages, ...current.messages],
        hasOlder: older.hasOlder,
      }));
    } catch {
      showToast("Não deu para carregar. Tente de novo.", "tired");
    } finally {
      setIsLoadingOlder(false);
    }
  }

  async function handleDelete(message: ClientMessage) {
    try {
      const result = await deleteMessageAction({ messageId: message.id });
      if (!result.ok) {
        showToast(result.error ?? "Não deu para apagar.", "tired");
        return;
      }
      setRoom((current) => ({
        ...current,
        messages: current.messages.filter((item) => item.id !== message.id),
      }));
      showToast("Mensagem apagada.", "idle");
      await refresh();
    } catch {
      showToast("Sem conexão. Tente de novo.", "tired");
    }
  }

  async function handleBlock(blocked: boolean) {
    try {
      const result = await setMemberBlockedAction({
        memberId: member.userId,
        blocked,
      });
      if (!result.ok) {
        showToast(result.error ?? "Não deu certo. Tente de novo.", "tired");
        return;
      }
      await refresh(true);
    } catch {
      showToast("Sem conexão. Tente de novo.", "tired");
    }
  }

  return (
    <div className="mx-auto -my-4 flex h-[calc(100dvh-3.5rem-1px)] w-full max-w-2xl flex-col md:-my-6 md:h-dvh">
      <header className="flex shrink-0 items-center gap-1 border-b py-2">
        <Link
          href="/mensagens"
          aria-label="Voltar para as mensagens"
          className={`${ICON_BUTTON} -ml-3`}
        >
          <ArrowLeft className="size-[1.375rem]" aria-hidden="true" />
        </Link>
        <h1 className="min-w-0 flex-1 text-[1.0625rem] font-extrabold">
          <Link
            href={`/membros/${member.handle}`}
            className="flex min-h-11 w-fit max-w-full items-center gap-3 rounded-xl pr-3 outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring"
          >
            <MemberAvatar
              author={member}
              fallbackSeed={member.userId}
              className="size-10"
            />
            <span className="truncate">{name}</span>
          </Link>
        </h1>
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger
            ref={menuRef}
            aria-label="Opções da conversa"
            className={`${ICON_BUTTON} -mr-2`}
          >
            <Ellipsis className="size-5" aria-hidden="true" />
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem
              onSelect={() =>
                blockedByMe ? void handleBlock(false) : setConfirmBlock(true)
              }
            >
              <Ban aria-hidden="true" />
              {blockedByMe ? "Desbloquear" : "Bloquear"}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </header>

      {/* De baixo para cima: abre no fim e nao pula quando entra mensagem antiga. */}
      <div
        ref={logRef}
        role="log"
        aria-label={`Conversa com ${name}`}
        tabIndex={0}
        className="flex min-h-0 flex-1 flex-col-reverse overflow-y-auto overscroll-contain rounded-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-inset"
      >
        <div className="px-1 pt-3 pb-1">
          {/* Fora da ancora de rolagem, senao o navegador segue o botao ate o topo. */}
          {hasOlder ? (
            <div className="flex justify-center pb-3 [overflow-anchor:none]">
              <Button
                variant="secondary"
                className="h-11"
                disabled={isLoadingOlder}
                onClick={() => void handleOlder()}
              >
                {isLoadingOlder ? (
                  <Loader2 className="animate-spin" aria-hidden="true" />
                ) : null}
                Ver mensagens anteriores
              </Button>
            </div>
          ) : null}

          {messages.length === 0 ? (
            <p className="py-6 text-center text-muted-foreground">
              Vocês ainda não conversaram.
            </p>
          ) : null}

          {messages.map((message, index) => {
            const previous = messages[index - 1];
            const next = messages[index + 1];
            const day = formatDay(message.at);
            return (
              <Fragment key={message.id}>
                {!previous || formatDay(previous.at) !== day ? (
                  <p
                    suppressHydrationWarning
                    className="py-3 text-center text-sm text-muted-foreground"
                  >
                    {day}
                  </p>
                ) : null}
                <MessageBubble
                  message={message}
                  authorName={name}
                  showTime={!next || !sameGroup(message, next)}
                  onDelete={(trigger: RefObject<HTMLElement | null>) => {
                    deleteTriggerRef.current = trigger.current;
                    setToDelete(message);
                  }}
                  onReport={() => setReportingId(message.id)}
                />
                {reportingId === message.id ? (
                  <div className="pb-3">
                    <ReportInline
                      targetType="message"
                      targetId={message.id}
                      onClose={() => setReportingId(null)}
                    />
                  </div>
                ) : null}
              </Fragment>
            );
          })}
        </div>
      </div>

      <p role="status" className="text-center text-sm text-muted-foreground">
        {isOffline ? "Sem conexão. Tentando de novo." : null}
      </p>

      {canWrite ? (
        <MessageComposer
          memberId={member.userId}
          memberName={name}
          onTyping={() => {
            activeAtRef.current = Date.now();
          }}
          onSent={handleSent}
        />
      ) : (
        <div className="flex shrink-0 flex-wrap items-center justify-center gap-x-4 gap-y-2 border-t pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-center text-muted-foreground">
          <p>
            {blockedByMe
              ? `Você bloqueou ${name}.`
              : "Não dá para mandar mensagem para esta pessoa."}
          </p>
          {blockedByMe ? (
            <Button
              variant="secondary"
              className="h-11"
              onClick={() => void handleBlock(false)}
            >
              Desbloquear
            </Button>
          ) : null}
        </div>
      )}

      <ConfirmDialog
        open={toDelete !== null}
        onOpenChange={(open) => {
          if (!open) {
            setToDelete(null);
          }
        }}
        title="Apagar a mensagem?"
        description={`Ela some para você e para ${name}.`}
        confirmLabel="Apagar"
        onConfirm={() => {
          if (toDelete) {
            void handleDelete(toDelete);
          }
        }}
        returnFocusRef={deleteTriggerRef}
      />
      <ConfirmDialog
        open={confirmBlock}
        onOpenChange={setConfirmBlock}
        title={`Bloquear ${name}?`}
        description="Vocês param de trocar mensagens e, se forem dupla de metas, a dupla termina. Os posts continuam aparecendo para os dois lados."
        confirmLabel="Bloquear"
        onConfirm={() => void handleBlock(true)}
        returnFocusRef={menuRef}
      />
    </div>
  );
}
