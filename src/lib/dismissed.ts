"use client";

import { useCallback, useSyncExternalStore } from "react";

const PREFIX = "fechado:";
const listeners = new Set<() => void>();
const memory = new Set<string>();

function isDismissed(key: string): boolean {
  try {
    return memory.has(key) || window.localStorage.getItem(PREFIX + key) !== null;
  } catch {
    return memory.has(key);
  }
}

function subscribe(notify: () => void): () => void {
  listeners.add(notify);
  return () => listeners.delete(notify);
}

/** Convite que a pessoa ja viu ou fechou neste aparelho. No servidor conta como fechado. */
export function useDismissed(key: string): [boolean, () => void] {
  const dismissed = useSyncExternalStore(
    subscribe,
    () => isDismissed(key),
    () => true
  );
  const dismiss = useCallback(() => {
    memory.add(key);
    try {
      window.localStorage.setItem(PREFIX + key, "1");
    } catch {
      // Sem armazenamento, vale ate recarregar.
    }
    listeners.forEach((notify) => notify());
  }, [key]);
  return [dismissed, dismiss];
}
