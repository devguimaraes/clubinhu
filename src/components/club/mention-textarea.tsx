"use client";

import {
  type ComponentProps,
  type KeyboardEvent,
  type RefObject,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Textarea } from "@/components/ui/textarea";
import { activeMention } from "@/lib/mentions";
import {
  MemberOptions,
  type SuggestedMember,
  useMemberSuggestions,
} from "./member-suggestions";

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
  const nextCaretRef = useRef<number | null>(null);
  const [caret, setCaret] = useState<number | null>(null);
  const [dismissedAt, setDismissedAt] = useState<number | null>(null);

  const mention = caret === null ? null : activeMention(value, caret);
  const query =
    mention && mention.start !== dismissedAt ? mention.query : null;
  const suggestions = useMemberSuggestions(query, pick);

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

  function pick(member: SuggestedMember) {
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
    if (suggestions.handleKeyDown(event)) {
      return;
    }
    if (suggestions.isOpen && event.key === "Escape") {
      event.preventDefault();
      setDismissedAt(mention?.start ?? null);
      return;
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
        {...suggestions.fieldProps}
        data-mentioning={suggestions.isOpen}
      />
      <MemberOptions
        suggestions={suggestions}
        label="Mencionar"
        className={listClassName}
      />
    </>
  );
}
