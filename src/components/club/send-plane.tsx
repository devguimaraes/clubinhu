"use client";

import { useState } from "react";
import { Loader2, type LucideIcon, SendHorizontal } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * O aviao decola ao enviar e outro pousa quando termina. O botao em volta
 * precisa de `overflow-clip`. Se demorar, aparece o indicador de espera.
 */
export function SendPlane({
  sending,
  icon: Icon = SendHorizontal,
  className,
}: {
  sending: boolean;
  icon?: LucideIcon;
  className?: string;
}) {
  const [hasFlown, setHasFlown] = useState(false);
  if (sending && !hasFlown) {
    setHasFlown(true);
  }

  return (
    <span className="relative" aria-hidden="true">
      <Icon
        className={cn(
          className,
          sending ? "plane-off" : hasFlown && "plane-in"
        )}
      />
      {sending ? (
        <span className="plane-wait absolute inset-0">
          <Loader2 className={cn(className, "animate-spin")} />
        </span>
      ) : null}
    </span>
  );
}
