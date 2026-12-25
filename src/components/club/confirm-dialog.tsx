"use client";

import type { RefObject } from "react";
import { AlertDialog } from "radix-ui";
import { Eyes } from "@/components/brand";
import { Button } from "@/components/ui/button";

export interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => void;
  /** Recebe o foco ao fechar, pois o item de menu que abriu ja sumiu. */
  returnFocusRef?: RefObject<HTMLElement | null>;
}

/** Confirmacao de uma acao que apaga conteudo. */
export function ConfirmDialog({
  open,
  onOpenChange,
  title = "Tem certeza?",
  description,
  confirmLabel,
  onConfirm,
  returnFocusRef,
}: ConfirmDialogProps) {
  return (
    <AlertDialog.Root open={open} onOpenChange={onOpenChange}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="overlay-fade fixed inset-0 z-50 bg-brand-ink/55" />
        <div className="pointer-events-none fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
          <AlertDialog.Content
            onCloseAutoFocus={(event) => {
              if (returnFocusRef?.current) {
                event.preventDefault();
                returnFocusRef.current.focus();
              }
            }}
            className="sheet-rise pointer-events-auto w-full rounded-t-3xl bg-popover px-5 pt-8 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-center text-popover-foreground outline-none sm:max-w-sm sm:rounded-3xl"
          >
            <Eyes mood="doubtful" className="mx-auto w-32 text-brand-blue" />
            <AlertDialog.Title className="mt-5 text-2xl font-extrabold">
              {title}
            </AlertDialog.Title>
            <AlertDialog.Description className="mt-2 text-muted-foreground">
              {description}
            </AlertDialog.Description>
            <div className="mt-6 grid grid-cols-2 gap-2.5">
              <AlertDialog.Cancel asChild>
                <Button variant="secondary" size="lg">
                  Deixa lá
                </Button>
              </AlertDialog.Cancel>
              <AlertDialog.Action asChild>
                <Button variant="destructive" size="lg" onClick={onConfirm}>
                  {confirmLabel}
                </Button>
              </AlertDialog.Action>
            </div>
          </AlertDialog.Content>
        </div>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
