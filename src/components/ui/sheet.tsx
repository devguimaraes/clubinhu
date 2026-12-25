"use client";

import * as React from "react";
import { X } from "lucide-react";
import { Dialog as SheetPrimitive } from "radix-ui";
import { cn } from "@/lib/utils";

const Sheet = SheetPrimitive.Root;
const SheetTrigger = SheetPrimitive.Trigger;
const SheetClose = SheetPrimitive.Close;

/** Folha que sobe do rodape no celular e vira janela central no desktop. */
function SheetContent({
  title,
  className,
  children,
  ...props
}: Omit<React.ComponentProps<typeof SheetPrimitive.Content>, "title"> & {
  title: string;
}) {
  return (
    <SheetPrimitive.Portal>
      <SheetPrimitive.Overlay className="overlay-fade fixed inset-0 z-50 bg-brand-ink/55" />
      <div className="pointer-events-none fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
        <SheetPrimitive.Content
          data-slot="sheet-content"
          aria-describedby={undefined}
          className={cn(
            "sheet-rise pointer-events-auto max-h-[88dvh] w-full overflow-y-auto overscroll-contain rounded-t-3xl bg-popover px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-popover-foreground outline-none sm:max-w-md sm:rounded-3xl",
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
          <div className="mb-2 flex items-center justify-between">
            <SheetPrimitive.Title className="text-xl font-extrabold">
              {title}
            </SheetPrimitive.Title>
            <SheetPrimitive.Close
              aria-label="Fechar"
              className="-mr-2 flex size-11 items-center justify-center rounded-full outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring"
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
