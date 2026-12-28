"use client";

import { Eye, EyeOff } from "lucide-react";
import { useState } from "react";
import type { EyeMood } from "@/components/brand";
import Link from "@/components/link";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/** O Pauta fecha os olhos na digitacao e desconfia quando a senha aparece. */
export function usePasswordMood(): {
  mood: EyeMood;
  focused: (value: boolean) => void;
  revealed: boolean;
  toggle: () => void;
} {
  const [isFocused, setIsFocused] = useState(false);
  const [revealed, setRevealed] = useState(false);
  return {
    mood: revealed ? "doubtful" : isFocused ? "asleep" : "idle",
    focused: setIsFocused,
    revealed,
    toggle: () => setRevealed((current) => !current),
  };
}

export function PasswordField({
  id,
  value,
  onChange,
  state,
  isNew = false,
  forgot,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  state: ReturnType<typeof usePasswordMood>;
  isNew?: boolean;
  forgot?: { href: string; onClick: () => void };
}) {
  const Icon = state.revealed ? EyeOff : Eye;
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>Senha</Label>
      <div className="relative">
        <Input
          id={id}
          name="password"
          type={state.revealed ? "text" : "password"}
          autoComplete={isNew ? "new-password" : "current-password"}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onFocus={() => state.focused(true)}
          onBlur={() => state.focused(false)}
          className="h-12 pr-12"
          aria-describedby={isNew ? `${id}-hint` : undefined}
          {...(isNew ? { minLength: 8, maxLength: 128 } : {})}
          required
        />
        <button
          type="button"
          aria-label={state.revealed ? "Esconder a senha" : "Mostrar a senha"}
          onClick={state.toggle}
          className="absolute top-0.5 right-0.5 flex size-11 items-center justify-center rounded-lg outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
        >
          <Icon className="size-5" aria-hidden="true" />
        </button>
      </div>
      {isNew ? (
        <p id={`${id}-hint`} className="text-sm text-muted-foreground">
          Oito caracteres ou mais.
        </p>
      ) : null}
      {forgot ? (
        <Link
          href={forgot.href}
          onClick={forgot.onClick}
          className="inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4"
        >
          Esqueci a senha
        </Link>
      ) : null}
    </div>
  );
}
