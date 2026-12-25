"use client";

import {
  type ComponentProps,
  type KeyboardEvent,
  type RefObject,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Textarea } from "@/components/ui/textarea";
import { activeMention } from "@/lib/mentions";
import type { ClientAuthorSummary } from "@/lib/presentation";
import { cn } from "@/lib/utils";
import { MemberAvatar } from "./member-avatar";

const DEBOUNCE_MS = 150;

interface Suggestion extends ClientAuthorSummary {
  userId: string;
  handle: string;
}

/** Enquanto a proxima letra e buscada, fica quem ainda combina. */
function stillMatching(
  found: { query: string; members: Suggestion[] },
  query: string
): Suggestion[] {
  if (found.query === query) {
    return found.members;
  }
  const typed = query.toLowerCase();
  return found.members.filter(
    (member) =>
      member.handle.startsWith(typed) ||
      ` ${member.displayName ?? ""}`.toLowerCase().includes(` ${typed}`)
  );
}

export interface MentionTextareaProps
  extends Omit<
    ComponentProps<"textarea">,
    "value" | "onChange" | "onSelect" | "onBlur" | "ref"
  > {
  value: string;
  onValueChange: (value: string) => void;
  ref?: RefObject<HTMLTextAreaElement | null>;
  /** Onde a lista aparece. Sem isso, ela abre logo abaixo do campo. */
  listClassName?: string;
}

/** Campo de texto que sugere Members depois de um @. */
export function MentionTextarea({
  value,
  onValueChange,
  ref,
  listClassName,
  onKeyDown,
  ...props
}: MentionTextareaProps) {
  const ownRef = useRef<HTMLTextAreaElement | null>(null);
  const fieldRef = ref ?? ownRef;
  const listId = useId();
  const nextCaretRef = useRef<number | null>(null);
  const [caret, setCaret] = useState<number | null>(null);
  const [dismissedAt, setDismissedAt] = useState<number | null>(null);
  const [found, setFound] = useState<{ query: string; members: Suggestion[] }>({
    query: "",
    members: [],
  });
  const [activeIndex, setActiveIndex] = useState(0);

  const mention = caret === null ? null : activeMention(value, caret);
  const query =
    mention && mention.start !== dismissedAt ? mention.query : null;
  const members = query === null ? [] : stillMatching(found, query);
  const isOpen = members.length > 0;
  const active = members[Math.min(activeIndex, members.length - 1)];
  const optionId = (member: Suggestion) => `${listId}-${member.userId}`;

  useEffect(() => {
    if (query === null) {
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(
          `/api/membros?q=${encodeURIComponent(query)}`,
          { cache: "no-store", signal: controller.signal }
        );
        if (response.ok) {
          const payload = (await response.json()) as { members: Suggestion[] };
          setFound({ query, members: payload.members });
          setActiveIndex(0);
        }
      } catch {
        // Sem sugestao, o @ ainda pode ser escrito inteiro.
      }
    }, DEBOUNCE_MS);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  // O React joga o cursor para o fim quando o texto muda por fora.
  useLayoutEffect(() => {
    if (nextCaretRef.current !== null) {
      fieldRef.current?.setSelectionRange(
        nextCaretRef.current,
        nextCaretRef.current
      );
      nextCaretRef.current = null;
    }
  }, [value, fieldRef]);

  function pick(member: Suggestion) {
    if (!mention || caret === null) {
      return;
    }
    const after = value.slice(caret);
    const inserted = `@${member.handle}${/^\s/.test(after) ? "" : " "}`;
    const next = value.slice(0, mention.start) + inserted + after;
    if (props.maxLength !== undefined && next.length > props.maxLength) {
      return;
    }
    nextCaretRef.current = mention.start + inserted.length;
    setCaret(null);
    onValueChange(next);
    fieldRef.current?.focus({ preventScroll: true });
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (isOpen && active && !event.nativeEvent.isComposing) {
      const step =
        event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
      if (step !== 0) {
        event.preventDefault();
        setActiveIndex(
          (members.indexOf(active) + step + members.length) % members.length
        );
        return;
      }
      if ((event.key === "Enter" || event.key === "Tab") && !event.shiftKey) {
        event.preventDefault();
        pick(active);
        return;
      }
      if (event.key === "Escape") {
        event.preventDefault();
        setDismissedAt(mention?.start ?? null);
        return;
      }
    }
    onKeyDown?.(event);
  }

  return (
    <>
      <Textarea
        {...props}
        ref={fieldRef}
        value={value}
        onChange={(event) => {
          onValueChange(event.target.value);
          setCaret(event.target.selectionStart);
          if (!event.target.value.includes("@")) {
            setDismissedAt(null);
          }
        }}
        onSelect={(event) => {
          const { selectionStart, selectionEnd } = event.currentTarget;
          // So acompanha o cursor com a lista aberta: um toque no texto nao a abre.
          setCaret((current) =>
            current !== null && selectionStart === selectionEnd
              ? selectionStart
              : null
          );
        }}
        onBlur={() => setCaret(null)}
        onKeyDown={handleKeyDown}
        aria-autocomplete="list"
        aria-controls={isOpen ? listId : undefined}
        aria-activedescendant={isOpen && active ? optionId(active) : undefined}
        data-mentioning={isOpen}
      />
      <span role="status" className="sr-only">
        {isOpen
          ? `${members.length} ${members.length === 1 ? "pessoa" : "pessoas"} para mencionar.`
          : null}
      </span>
      {isOpen ? (
        <ul
          id={listId}
          role="listbox"
          aria-label="Mencionar"
          className={cn(
            "z-30 rounded-2xl border bg-popover p-1.5 text-popover-foreground shadow-lg",
            listClassName
          )}
        >
          {members.map((member) => (
            <li
              key={member.userId}
              id={optionId(member)}
              role="option"
              aria-selected={member === active}
              // Sem isso o campo perde o foco e o teclado do celular fecha.
              onPointerDown={(event) => event.preventDefault()}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => pick(member)}
              className={cn(
                "flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-2 py-1.5 hover:bg-muted",
                member === active && "bg-accent text-accent-foreground"
              )}
            >
              <MemberAvatar
                author={member}
                fallbackSeed={member.userId}
                className="size-8"
              />
              <span className="min-w-0 truncate">
                <span className="font-bold">{member.displayName}</span>{" "}
                <span className="text-sm">@{member.handle}</span>
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </>
  );
}
