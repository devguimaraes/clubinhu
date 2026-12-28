"use client";

import { type RefObject, useRef } from "react";
import { Ellipsis, Flag, Trash2 } from "lucide-react";
import { BodyText } from "@/components/club/body-text";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { ClientMessage } from "@/lib/message-view";
import { formatClock } from "@/lib/relative-time";
import { cn } from "@/lib/utils";

export function MessageBubble({
  message,
  authorName,
  showTime,
  onDelete,
  onReport,
}: {
  message: ClientMessage;
  authorName: string;
  /** So a ultima de cada bloco mostra a hora. */
  showTime: boolean;
  onDelete: (trigger: RefObject<HTMLElement | null>) => void;
  onReport: () => void;
}) {
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const { isOwn } = message;
  const clock = formatClock(message.at);

  return (
    <div
      className={cn(
        "group flex flex-col",
        isOwn ? "items-end" : "items-start",
        showTime ? "mb-3" : "mb-1"
      )}
    >
      <div
        className={cn(
          "flex max-w-[88%] items-center gap-1",
          isOwn && "flex-row-reverse"
        )}
      >
        <p
          className={cn(
            "min-w-0 rounded-2xl px-3.5 py-2 leading-snug wrap-anywhere whitespace-pre-wrap",
            isOwn ? "bg-accent text-accent-foreground" : "bg-muted",
            showTime && (isOwn ? "rounded-br-md" : "rounded-bl-md")
          )}
        >
          <span className="sr-only">{isOwn ? "Você" : authorName}: </span>
          <BodyText text={message.body} mentions={[]} />
        </p>
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger
            ref={triggerRef}
            aria-label={`Opções da mensagem das ${clock}`}
            className="relative flex size-7 shrink-0 items-center justify-center rounded-full text-muted-foreground outline-none before:absolute before:-inset-2 hover:bg-muted focus-visible:opacity-100 focus-visible:ring-[3px] focus-visible:ring-ring data-[state=open]:opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:focus-visible:opacity-100 [@media(hover:hover)]:data-[state=open]:opacity-100"
          >
            <Ellipsis className="size-4" aria-hidden="true" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align={isOwn ? "end" : "start"}>
            {isOwn ? (
              <DropdownMenuItem
                variant="destructive"
                onSelect={() => onDelete(triggerRef)}
              >
                <Trash2 aria-hidden="true" />
                Apagar
              </DropdownMenuItem>
            ) : (
              <DropdownMenuItem onSelect={onReport}>
                <Flag aria-hidden="true" />
                Denunciar
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      {showTime ? (
        <time
          dateTime={message.at}
          className="mt-1 px-1 text-[0.8125rem] text-muted-foreground"
        >
          {clock}
        </time>
      ) : null}
    </div>
  );
}
