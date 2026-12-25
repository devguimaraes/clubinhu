"use client";

import { lazy, Suspense, useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";
import type { VisualName } from "./visuals";

const Visuals = lazy(() => import("./visuals"));

const subscribe = () => () => undefined;

/**
 * Desenho decorativo, montado so no navegador: no servidor ele triplicaria o
 * HTML e a CPU de cada visita. `dynamic` com `ssr: false` faria o mesmo, mas
 * custa um erro interno por desenho. Reserve a altura em `className`.
 */
export function Visual({
  name,
  className,
}: {
  name: VisualName;
  className: string;
}) {
  const isBrowser = useSyncExternalStore(
    subscribe,
    () => true,
    () => false
  );
  return (
    <div
      aria-hidden="true"
      className={cn("flex w-full items-end justify-center", className)}
    >
      {isBrowser ? (
        <Suspense>
          <Visuals name={name} />
        </Suspense>
      ) : null}
    </div>
  );
}
