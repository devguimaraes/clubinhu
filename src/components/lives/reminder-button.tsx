"use client";

import { Bell, Check } from "lucide-react";
import { useState, useTransition } from "react";
import { setLiveReminderAction } from "@/app/(club)/lives/actions";
import { useToast } from "@/components/club/toast";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function ReminderButton({
  liveId,
  initialReminded,
}: {
  liveId: string;
  initialReminded: boolean;
}) {
  const showToast = useToast();
  const [reminded, setReminded] = useState(initialReminded);
  const [isPending, startTransition] = useTransition();
  const Icon = reminded ? Check : Bell;

  function toggle() {
    const next = !reminded;
    startTransition(async () => {
      const result = await setLiveReminderAction({ liveId, remind: next });
      if (!result.ok) {
        showToast(result.error ?? "Não deu para salvar o lembrete.", "tired");
        return;
      }
      setReminded(next);
      showToast(
        next
          ? "Combinado. Vai um e-mail quando a sala abrir."
          : "Lembrete desligado.",
        next ? "happy" : "idle"
      );
    });
  }

  return (
    <Button
      type="button"
      size="lg"
      aria-pressed={reminded}
      loading={isPending}
      onClick={toggle}
      className="bg-white text-brand-ink hover:bg-white/90 focus-visible:ring-white"
    >
      {isPending ? null : (
        <Icon
          className={cn(
            "size-[1.1875rem]",
            reminded && !initialReminded && "check-draw"
          )}
          aria-hidden="true"
        />
      )}
      {reminded ? "Lembrete ligado" : "Receber lembrete por e-mail"}
    </Button>
  );
}
