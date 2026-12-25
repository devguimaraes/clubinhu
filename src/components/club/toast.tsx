"use client";

import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { Eyes, type EyeMood } from "@/components/brand";

const TOAST_MS = 4_000;

type ShowToast = (message: string, mood?: EyeMood) => void;

const ToastContext = createContext<ShowToast>(() => undefined);

/** Aviso curto depois de uma acao. Erro de formulario fica no formulario. */
export function useToast(): ShowToast {
  return useContext(ToastContext);
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{
    id: number;
    message: string;
    mood: EyeMood;
  } | null>(null);
  const timerRef = useRef<number | undefined>(undefined);

  const show = useCallback<ShowToast>((message, mood = "happy") => {
    window.clearTimeout(timerRef.current);
    setToast((previous) => ({ id: (previous?.id ?? 0) + 1, message, mood }));
    timerRef.current = window.setTimeout(() => setToast(null), TOAST_MS);
  }, []);

  useEffect(() => () => window.clearTimeout(timerRef.current), []);

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div
        role="status"
        className="pointer-events-none fixed inset-x-4 bottom-24 z-[60] flex justify-center"
      >
        {toast ? (
          <p
            key={toast.id}
            className="drop-in flex items-center gap-3 rounded-2xl bg-foreground py-3 pr-5 pl-4 text-sm font-semibold text-background shadow-lg"
          >
            <Eyes mood={toast.mood} className="w-9 text-brand-blue" />
            {toast.message}
          </p>
        ) : null}
      </div>
    </ToastContext.Provider>
  );
}
