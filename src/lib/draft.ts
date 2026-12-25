"use client";

import { useCallback, useSyncExternalStore } from "react";

const PREFIX = "rascunho:";
const listeners = new Set<() => void>();
/** Navegacao privada pode negar o localStorage; ai vale so nesta aba. */
const memory = new Map<string, string>();

function readDraft(key: string): string {
  try {
    return window.localStorage.getItem(PREFIX + key) ?? memory.get(key) ?? "";
  } catch {
    return memory.get(key) ?? "";
  }
}

function writeDraft(key: string, value: string): void {
  try {
    if (value) {
      window.localStorage.setItem(PREFIX + key, value);
    } else {
      window.localStorage.removeItem(PREFIX + key);
    }
    memory.delete(key);
  } catch {
    memory.set(key, value);
  }
  listeners.forEach((notify) => notify());
}

function subscribe(notify: () => void): () => void {
  listeners.add(notify);
  return () => listeners.delete(notify);
}

/** Texto que sobrevive a queda da pagina, guardado so neste aparelho. */
export function useDraft(key: string): [string, (value: string) => void] {
  const value = useSyncExternalStore(
    subscribe,
    () => readDraft(key),
    () => ""
  );
  const setValue = useCallback(
    (next: string) => writeDraft(key, next),
    [key]
  );
  return [value, setValue];
}

/** Ao sair da conta: o proximo a usar o aparelho nao ve nada. */
export function clearDrafts(): void {
  memory.clear();
  try {
    for (const key of Object.keys(window.localStorage)) {
      if (key.startsWith(PREFIX)) {
        window.localStorage.removeItem(key);
      }
    }
  } catch {
    // Nada foi guardado.
  }
  listeners.forEach((notify) => notify());
}
