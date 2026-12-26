import { Check } from "lucide-react";
import { GOAL_WEEKS } from "@/lib/goal-month";
import { cn } from "@/lib/utils";

/** Uma bola por semana da meta. Semana sem registro nao e cobrada. */
export function GoalWeeks({
  firstWeek,
  registered,
  currentWeek = null,
  size = "default",
}: {
  firstWeek: number;
  registered: readonly number[];
  currentWeek?: number | null;
  size?: "default" | "sm";
}) {
  const weeks = GOAL_WEEKS.filter((week) => week >= firstWeek);
  return (
    <div>
      <p className="sr-only">
        {registered.length} de {weeks.length}{" "}
        {weeks.length === 1 ? "semana registrada" : "semanas registradas"}
      </p>
      <div aria-hidden="true" className="flex gap-1.5">
        {weeks.map((week) => {
          const isDone = registered.includes(week);
          return (
            <span
              key={week}
              className={cn(
                "flex items-center justify-center rounded-full",
                size === "sm" ? "size-5" : "size-7",
                isDone
                  ? "bg-foreground text-background"
                  : week === currentWeek
                    ? "border-2 border-foreground"
                    : "bg-foreground/12"
              )}
            >
              {isDone ? (
                <Check
                  className={size === "sm" ? "size-3" : "size-4"}
                  strokeWidth={3}
                />
              ) : null}
            </span>
          );
        })}
      </div>
    </div>
  );
}
