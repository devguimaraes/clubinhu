"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import type { ActionResult } from "@/app/(club)/actions";
import type { EyeMood } from "@/components/brand";
import { useToast } from "@/components/club/toast";

/** Faz a acao, conta como foi e atualiza a pagina. */
export function useGoalAction() {
  const router = useRouter();
  const showToast = useToast();
  const [isPending, startTransition] = useTransition();

  function run<Data>(
    action: () => Promise<ActionResult<Data>>,
    onDone?: (
      data: Data | undefined
    ) => { message: string; mood: EyeMood } | void
  ) {
    startTransition(async () => {
      try {
        const result = await action();
        if (!result.ok) {
          showToast(result.error ?? "Não deu certo. Tente de novo.", "tired");
          return;
        }
        const toast = onDone?.(result.data);
        if (toast) {
          showToast(toast.message, toast.mood);
        }
        router.refresh();
      } catch {
        showToast("Sem conexão. Tente de novo.", "tired");
      }
    });
  }

  return { isPending, run };
}
