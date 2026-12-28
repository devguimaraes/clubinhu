"use client";

import dynamic from "next/dynamic";
import { type ReactNode, useRef, useState } from "react";
import type { ShareSubject } from "./share-sheet";

// So baixa o desenho e o gravador quando alguem abre a folha.
const ShareSheet = dynamic(
  () => import("./share-sheet").then((module) => module.ShareSheet),
  { ssr: false }
);

export function ShareButton({
  subject,
  label,
  className,
  onClosed,
  children,
}: {
  subject: ShareSubject;
  /** Nome acessivel, quando o texto do botao nao basta. */
  label?: string;
  className?: string;
  onClosed?: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLButtonElement | null>(null);
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        ref={ref}
        type="button"
        aria-haspopup="dialog"
        aria-label={label}
        onClick={() => setOpen(true)}
        className={className}
      >
        {children}
      </button>
      {open ? (
        <ShareSheet
          subject={subject}
          onClose={() => {
            setOpen(false);
            onClosed?.();
          }}
          returnFocusRef={ref}
        />
      ) : null}
    </>
  );
}
