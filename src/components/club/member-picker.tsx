"use client";

import { type KeyboardEvent, useState } from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import {
  MemberOptions,
  type SuggestedMember,
  useMemberSuggestions,
} from "./member-suggestions";

const QUERY_MAX = 30;

/** Campo que acha uma pessoa do clube pelo nome ou pelo @. */
export function MemberPicker({
  label,
  onPick,
}: {
  label: string;
  onPick: (member: SuggestedMember) => void;
}) {
  const [text, setText] = useState("");
  const [isFocused, setIsFocused] = useState(false);
  const query = text.trim().replace(/^@/, "");
  const suggestions = useMemberSuggestions(
    isFocused && query ? query : null,
    (member) => {
      setText("");
      onPick(member);
    }
  );

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (!suggestions.handleKeyDown(event) && event.key === "Escape") {
      setText("");
    }
  }

  return (
    <div className="relative">
      <Search
        className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground"
        aria-hidden="true"
      />
      <Input
        role="combobox"
        aria-expanded={suggestions.isOpen}
        aria-label={label}
        placeholder={label}
        autoComplete="off"
        maxLength={QUERY_MAX}
        value={text}
        onChange={(event) => setText(event.target.value)}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        onKeyDown={handleKeyDown}
        className="h-12 rounded-full pr-4 pl-11 md:text-base"
        {...suggestions.fieldProps}
      />
      <MemberOptions
        suggestions={suggestions}
        label={label}
        className="absolute inset-x-0 top-full mt-2"
      />
      {suggestions.isSettled && !suggestions.isOpen ? (
        <p
          role="status"
          className="absolute inset-x-0 top-full z-30 mt-2 rounded-2xl border bg-popover px-4 py-3 text-popover-foreground shadow-lg"
        >
          Ninguém com esse nome por aqui.
        </p>
      ) : null}
    </div>
  );
}
