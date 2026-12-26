import type { ReactNode } from "react";
import type { GoalView } from "@/modules/goals";

/** Os registros das semanas, da mais nova para a mais antiga. */
export function GoalNotes({
  checkIns,
  children,
}: {
  checkIns: GoalView["checkIns"];
  /** Vai ao lado da semana mais nova. */
  children?: ReactNode;
}) {
  if (checkIns.length === 0) {
    return null;
  }
  return (
    <ul className="space-y-3">
      {checkIns.map(({ week, note }, index) => (
        <li key={week} className="flex items-start gap-2 leading-snug">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold">Semana {week}</p>
            <p className="wrap-anywhere whitespace-pre-wrap">{note}</p>
          </div>
          {index === 0 ? children : null}
        </li>
      ))}
    </ul>
  );
}
