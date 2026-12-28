"use client";

import { type KeyboardEvent, useEffect, useId, useState } from "react";
import type { ClientAuthorSummary } from "@/lib/presentation";
import { cn } from "@/lib/utils";
import { MemberAvatar } from "./member-avatar";

const DEBOUNCE_MS = 150;

export interface SuggestedMember extends ClientAuthorSummary {
  userId: string;
  handle: string;
}

/** Enquanto a proxima letra e buscada, fica quem ainda combina. */
function stillMatching(
  found: { query: string; members: SuggestedMember[] },
  query: string
): SuggestedMember[] {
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

/** Busca Members enquanto a pessoa digita e anda pela lista com o teclado. */
export function useMemberSuggestions(
  query: string | null,
  onPick: (member: SuggestedMember) => void
) {
  const listId = useId();
  const [found, setFound] = useState<{
    query: string | null;
    members: SuggestedMember[];
  }>({ query: null, members: [] });
  const [activeIndex, setActiveIndex] = useState(0);

  const members =
    query === null
      ? []
      : stillMatching({ query: found.query ?? "", members: found.members }, query);
  const active = members[Math.min(activeIndex, members.length - 1)];
  const isOpen = members.length > 0;
  const optionId = (member: SuggestedMember) => `${listId}-${member.userId}`;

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
          const payload = (await response.json()) as {
            members: SuggestedMember[];
          };
          setFound({ query, members: payload.members });
          setActiveIndex(0);
        }
      } catch {
        // Sem sugestao, ainda da para escrever o @ inteiro.
      }
    }, DEBOUNCE_MS);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  /** Verdadeiro quando a tecla ja foi usada na lista. */
  function handleKeyDown(event: KeyboardEvent): boolean {
    if (!active || event.nativeEvent.isComposing) {
      return false;
    }
    const step =
      event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
    if (step !== 0) {
      event.preventDefault();
      setActiveIndex(
        (members.indexOf(active) + step + members.length) % members.length
      );
      return true;
    }
    if ((event.key === "Enter" || event.key === "Tab") && !event.shiftKey) {
      event.preventDefault();
      onPick(active);
      return true;
    }
    return false;
  }

  return {
    members,
    active,
    isOpen,
    /** A busca desta exata palavra ja voltou. */
    isSettled: query !== null && found.query === query,
    listId,
    optionId,
    onPick,
    handleKeyDown,
    fieldProps: {
      "aria-autocomplete": "list" as const,
      "aria-controls": isOpen ? listId : undefined,
      "aria-activedescendant":
        isOpen && active ? optionId(active) : undefined,
    },
  };
}

export function MemberOptions({
  suggestions,
  label,
  className,
}: {
  suggestions: ReturnType<typeof useMemberSuggestions>;
  label: string;
  className?: string;
}) {
  const { members, active, isOpen, listId, optionId, onPick } = suggestions;
  return (
    <>
      <span role="status" className="sr-only">
        {isOpen
          ? `${members.length} ${members.length === 1 ? "pessoa" : "pessoas"} na lista.`
          : null}
      </span>
      {isOpen ? (
        <ul
          id={listId}
          role="listbox"
          aria-label={label}
          className={cn(
            "z-30 rounded-2xl border bg-popover p-1.5 text-popover-foreground shadow-lg",
            className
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
              onClick={() => onPick(member)}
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
