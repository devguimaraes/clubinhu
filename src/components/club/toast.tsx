"use client";

import {
  createContext,
  type PointerEvent,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { Eyes, type EyeMood } from "@/components/brand";
import { useDragAway } from "@/components/ui/use-drag-away";

const TOAST_MS = 4_000;
/** Tempo que sobra depois que a pessoa solta o aviso. */
const RESUME_MS = 2_000;
const LEAVE_MS = 200;
const SWIPE_PX = 32;

type ShowToast = (message: string, mood?: EyeMood) => void;

const ToastContext = createContext<ShowToast>(() => undefined);

/** Aviso curto depois de uma acao. Erro de formulario fica no formulario. */
export function useToast(): ShowToast {
  return useContext(ToastContext);
}

/** Segurar ou parar o mouse em cima espera a leitura; puxar para baixo tira. */
function ToastCard({
  message,
  mood,
  onGone,
}: {
  message: string;
  mood: EyeMood;
  onGone: () => void;
}) {
  const cardRef = useRef<HTMLParagraphElement | null>(null);
  const [held, setHeld] = useState(false);
  const [wasHeld, setWasHeld] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const drag = useDragAway({
    targetRef: cardRef,
    distance: SWIPE_PX,
    onAway: () => setLeaving(true),
  });

  useEffect(() => {
    if (leaving) {
      const timer = window.setTimeout(onGone, LEAVE_MS);
      return () => window.clearTimeout(timer);
    }
    if (held) {
      return;
    }
    const timer = window.setTimeout(
      () => setLeaving(true),
      wasHeld ? RESUME_MS : TOAST_MS
    );
    return () => window.clearTimeout(timer);
  }, [held, leaving, onGone, wasHeld]);

  function hold() {
    setHeld(true);
    setWasHeld(true);
  }

  function letGo(event: PointerEvent<HTMLElement>) {
    // O mouse continua em cima depois de soltar o botao.
    if (event.pointerType !== "mouse" || event.type === "pointerleave") {
      setHeld(false);
    }
  }

  return (
    <p
      ref={cardRef}
      data-leaving={leaving}
      onPointerEnter={hold}
      onPointerLeave={letGo}
      onPointerDown={drag.onPointerDown}
      onPointerMove={drag.onPointerMove}
      onPointerUp={(event) => {
        drag.onPointerUp(event);
        letGo(event);
      }}
      onPointerCancel={(event) => {
        drag.onPointerCancel(event);
        letGo(event);
      }}
      className="toast-card drag-away pointer-events-auto flex touch-none items-center gap-3 rounded-2xl bg-foreground py-3 pr-5 pl-4 text-sm font-semibold text-background shadow-lg select-none"
    >
      <Eyes
        mood={held ? "awake" : mood}
        className="w-9 text-brand-blue"
      />
      {message}
    </p>
  );
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{
    id: number;
    message: string;
    mood: EyeMood;
  } | null>(null);

  const show = useCallback<ShowToast>((message, mood = "happy") => {
    setToast((previous) => ({ id: (previous?.id ?? 0) + 1, message, mood }));
  }, []);
  const clear = useCallback(() => setToast(null), []);

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div
        role="status"
        className="pointer-events-none fixed inset-x-4 bottom-24 z-[60] flex justify-center"
      >
        {toast ? (
          <ToastCard
            key={toast.id}
            message={toast.message}
            mood={toast.mood}
            onGone={clear}
          />
        ) : null}
      </div>
    </ToastContext.Provider>
  );
}
