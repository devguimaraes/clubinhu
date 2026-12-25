"use client";

import * as React from "react";
import { X } from "lucide-react";
import { Dialog as SheetPrimitive } from "radix-ui";
import { cn } from "@/lib/utils";
import { useDragAway } from "./use-drag-away";

const Sheet = SheetPrimitive.Root;
const SheetTrigger = SheetPrimitive.Trigger;
const SheetClose = SheetPrimitive.Close;
const DRAG_CLOSE_PX = 96;

/**
 * Folha que sobe do rodape no celular e vira janela central no desktop. No
 * celular, puxar o topo para baixo fecha.
 */
function SheetContent({
  title,
  className,
  children,
  ...props
}: Omit<React.ComponentProps<typeof SheetPrimitive.Content>, "title"> & {
  title: string;
}) {
  const contentRef = React.useRef<HTMLDivElement | null>(null);
  const closeRef = React.useRef<HTMLButtonElement | null>(null);
  const drag = useDragAway({
    targetRef: contentRef,
    distance: DRAG_CLOSE_PX,
    onAway: () => closeRef.current?.click(),
  });

  return (
    <SheetPrimitive.Portal>
      <SheetPrimitive.Overlay className="overlay-fade fixed inset-0 z-50 bg-brand-ink/55" />
      <div className="pointer-events-none fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
        <SheetPrimitive.Content
          ref={contentRef}
          data-slot="sheet-content"
          aria-describedby={undefined}
          className={cn(
            "sheet-rise drag-away pointer-events-auto max-h-[88dvh] w-full overflow-y-auto overscroll-contain rounded-t-3xl bg-popover px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-popover-foreground outline-none sm:max-w-md sm:rounded-3xl",
            className
          )}
          onEscapeKeyDown={(event) => {
            // Esc fecha primeiro a lista de @, depois a folha.
            if (
              event.target instanceof HTMLElement &&
              event.target.dataset.mentioning === "true"
            ) {
              event.preventDefault();
            }
          }}
          {...props}
        >
          <div
            {...drag}
            className="sticky top-0 z-10 -mx-4 mb-1 flex touch-none items-center justify-between rounded-t-3xl bg-popover px-4 pt-3 pb-1 select-none max-sm:cursor-grab max-sm:before:absolute max-sm:before:top-1.5 max-sm:before:left-1/2 max-sm:before:h-1 max-sm:before:w-9 max-sm:before:-translate-x-1/2 max-sm:before:rounded-full max-sm:before:bg-rail sm:pointer-events-none sm:touch-auto"
          >
            <SheetPrimitive.Title className="text-xl font-extrabold">
              {title}
            </SheetPrimitive.Title>
            <SheetPrimitive.Close
              ref={closeRef}
              aria-label="Fechar"
              className="pointer-events-auto -mr-2 flex size-11 items-center justify-center rounded-full outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring"
            >
              <X className="size-5" aria-hidden="true" />
            </SheetPrimitive.Close>
          </div>
          {children}
        </SheetPrimitive.Content>
      </div>
    </SheetPrimitive.Portal>
  );
}

export { Sheet, SheetClose, SheetContent, SheetTrigger };
