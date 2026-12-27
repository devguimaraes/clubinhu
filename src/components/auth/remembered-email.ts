"use client";

import { useSyncExternalStore } from "react";

/** `pending` espera confirmacao; `login` foi digitado em "Entrar". */
type EmailUse = "pending" | "login";

const keyOf = (use: EmailUse) => `email:${use}`;
const subscribe = () => () => undefined;

/** So nesta aba, para a pessoa nao digitar duas vezes. */
export function rememberEmail(use: EmailUse, email: string): void {
  try {
    window.sessionStorage.setItem(keyOf(use), email);
  } catch {
    // Sem armazenamento, a proxima tela so comeca vazia.
  }
}

export function useRememberedEmail(use: EmailUse): string | null {
  return useSyncExternalStore(
    subscribe,
    () => {
      try {
        return window.sessionStorage.getItem(keyOf(use));
      } catch {
        return null;
      }
    },
    () => null
  );
}
