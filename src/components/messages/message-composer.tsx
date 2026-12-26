"use client";

import {
  type FormEvent,
  type KeyboardEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import { sendMessageAction } from "@/app/(club)/mensagens/actions";
import { LimitRing } from "@/components/club/limit-ring";
import { SendPlane } from "@/components/club/send-plane";
import { useToast } from "@/components/club/toast";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { MESSAGE_MAX } from "@/db/constants";
import { useDraft } from "@/lib/draft";
import type { ClientMessage } from "@/lib/message-view";
import { cn } from "@/lib/utils";

/** Com teclado de verdade, Enter envia. No toque, ele pula linha. */
const hasKeyboard = () =>
  window.matchMedia("(hover: hover) and (pointer: fine)").matches;

export function MessageComposer({
  memberId,
  memberName,
  onTyping,
  onSent,
}: {
  memberId: string;
  memberName: string;
  onTyping: () => void;
  onSent: (message: ClientMessage) => void;
}) {
  const showToast = useToast();
  const [body, setBody] = useDraft(`mensagem:${memberId}`);
  const [isSending, setIsSending] = useState(false);
  const fieldRef = useRef<HTMLTextAreaElement | null>(null);
  const hasText = body.trim().length > 0;

  useEffect(() => {
    if (hasKeyboard()) {
      fieldRef.current?.focus({ preventScroll: true });
    }
  }, []);

  async function send() {
    if (!hasText || isSending) {
      return;
    }
    setIsSending(true);
    try {
      const result = await sendMessageAction({ memberId, body });
      if (!result.ok || !result.data) {
        showToast(result.error ?? "A mensagem não saiu.", "tired");
        return;
      }
      setBody("");
      onSent(result.data);
    } catch {
      showToast("Sem conexão. O texto continua aí.", "tired");
    } finally {
      setIsSending(false);
      fieldRef.current?.focus({ preventScroll: true });
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing &&
      hasKeyboard()
    ) {
      event.preventDefault();
      void send();
    }
  }

  return (
    <form
      aria-label="Escrever mensagem"
      onSubmit={(event: FormEvent) => {
        event.preventDefault();
        void send();
      }}
      className="flex shrink-0 items-end gap-2 border-t pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))]"
    >
      <Textarea
        ref={fieldRef}
        aria-label={`Mensagem para ${memberName}`}
        placeholder="Escreva uma mensagem"
        maxLength={MESSAGE_MAX}
        readOnly={isSending}
        rows={1}
        value={body}
        onChange={(event) => {
          setBody(event.target.value);
          onTyping();
        }}
        onKeyDown={handleKeyDown}
        className="max-h-36 min-h-11 min-w-0 flex-1 resize-none rounded-3xl px-4 py-2.5 md:text-base"
      />
      <div className="relative shrink-0">
        <LimitRing
          length={body.length}
          max={MESSAGE_MAX}
          className="absolute bottom-full left-1 mb-2"
        />
        <Button
          type="submit"
          size="icon"
          aria-label="Enviar mensagem"
          disabled={!hasText || isSending}
          // Sem isso o campo perde o foco e o teclado do celular pisca.
          onMouseDown={(event) => event.preventDefault()}
          className={cn(
            "size-11 overflow-clip rounded-full transition-[background-color,opacity,scale] duration-200 ease-spring",
            isSending ? "disabled:opacity-100" : !hasText && "scale-90"
          )}
        >
          <SendPlane sending={isSending} className="size-5" />
        </Button>
      </div>
    </form>
  );
}
