"use client";

import { useSyncExternalStore } from "react";

const KEY = "cadastro:email";
const subscribe = () => () => undefined;

/** So nesta aba, para poder pedir o e-mail de confirmacao de novo. */
export function rememberPendingEmail(email: string): void {
  try {
    window.sessionStorage.setItem(KEY, email);
  } catch {
    // Sem armazenamento, a tela so nao oferece o reenvio.
  }
}

export function usePendingEmail(): string | null {
  return useSyncExternalStore(
    subscribe,
    () => {
      try {
        return window.sessionStorage.getItem(KEY);
      } catch {
        return null;
      }
    },
    () => null
  );
}
