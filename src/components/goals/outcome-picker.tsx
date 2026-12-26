"use client";

import { closeGoalAction } from "@/app/(club)/metas/actions";
import { Button } from "@/components/ui/button";
import type { GoalOutcome } from "@/db/constants";
import { useGoalAction } from "./use-goal-action";

const OPTIONS: readonly { value: GoalOutcome; label: string }[] = [
  { value: "done", label: "Cumpri" },
  { value: "partial", label: "Em parte" },
  { value: "missed", label: "Não cumpri" },
];

/** Um toque fecha a meta. Da para mudar depois. */
export function OutcomePicker({
  goalId,
  question,
  onClosed,
}: {
  goalId: string;
  question: string;
  onClosed?: () => void;
}) {
  const { isPending, run } = useGoalAction();
  return (
    <div role="group" aria-label={question} className="space-y-3">
      <p className="font-bold">{question}</p>
      <div className="grid grid-cols-3 gap-2">
        {OPTIONS.map((option) => (
          <Button
            key={option.value}
            variant="outline"
            disabled={isPending}
            onClick={() =>
              run(
                () => closeGoalAction({ goalId, outcome: option.value }),
                () => {
                  onClosed?.();
                  return option.value === "done"
                    ? { message: "Meta cumprida.", mood: "happy" }
                    : { message: "Resultado registrado.", mood: "idle" };
                }
              )
            }
            className="h-11 px-2"
          >
            {option.label}
          </Button>
        ))}
      </div>
    </div>
  );
}
