"use client";

import { useRef, useState } from "react";
import {
  CircleCheck,
  Ellipsis,
  Megaphone,
  Pencil,
  Trash2,
} from "lucide-react";
import { deleteGoalAction } from "@/app/(club)/metas/actions";
import { useCompose } from "@/components/club/compose-provider";
import { ConfirmDialog } from "@/components/club/confirm-dialog";
import { MemberAvatar } from "@/components/club/member-avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { GOAL_OUTCOME_LABELS } from "@/db/constants";
import { useDraft } from "@/lib/draft";
import { GOAL_WEEKS } from "@/lib/goal-month";
import type { GoalCalendar } from "@/lib/goal-view";
import type { ClientAuthorSummary } from "@/lib/presentation";
import type { GoalView } from "@/modules/goals";
import { CheckInForm } from "./check-in-form";
import { GoalForm } from "./goal-form";
import { GoalNotes } from "./goal-notes";
import { GoalWeeks } from "./goal-weeks";
import { OutcomePicker } from "./outcome-picker";
import { useGoalAction } from "./use-goal-action";

const ICON_BUTTON =
  "flex size-11 shrink-0 items-center justify-center rounded-full outline-none hover:bg-foreground/8 focus-visible:ring-[3px] focus-visible:ring-ring";

type Editing = "goal" | "week" | "outcome" | null;

export function OwnGoal({
  goal,
  calendar,
  viewer,
  isPrimary,
}: {
  goal: GoalView;
  calendar: GoalCalendar;
  viewer: { id: string; author: ClientAuthorSummary };
  /** Falso quando ha um convite esperando resposta em cima. */
  isPrimary: boolean;
}) {
  const [editing, setEditing] = useState<Editing>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const menuRef = useRef<HTMLButtonElement | null>(null);
  const [draft, setDraft] = useDraft("post");
  const openCompose = useCompose();
  const { run } = useGoalAction();
  const { week } = calendar;
  const thisWeek = goal.checkIns.find((item) => item.week === week);
  const isRunning = week !== null && goal.outcome === null;
  const isLastWeek = week === GOAL_WEEKS.length;
  const stopEditing = () => setEditing(null);

  function handleShare() {
    const text = `Cumpri a minha meta de ${calendar.name}: ${goal.body}\n\n`;
    // Rascunho que ja existia continua la, embaixo.
    if (!draft.includes(text.trim())) {
      setDraft(text + draft);
    }
    openCompose();
  }

  if (editing === "goal") {
    return (
      <GoalForm
        month={calendar.month}
        monthName={calendar.name}
        goal={goal}
        onSaved={stopEditing}
        onCancel={stopEditing}
      />
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex items-start gap-3">
        <MemberAvatar author={viewer.author} fallbackSeed={viewer.id} />
        <div className="min-w-0 flex-1">
          <p className="leading-snug">Você</p>
          <h2 className="text-2xl leading-tight font-extrabold wrap-anywhere">
            {goal.body}
          </h2>
        </div>
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger
            ref={menuRef}
            aria-label="Opções da sua meta"
            className={`${ICON_BUTTON} -mt-1 -mr-2`}
          >
            <Ellipsis className="size-5" aria-hidden="true" />
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            {goal.outcome === null ? (
              <DropdownMenuItem onSelect={() => setEditing("goal")}>
                <Pencil aria-hidden="true" />
                Editar
              </DropdownMenuItem>
            ) : null}
            {week !== null ? (
              <DropdownMenuItem onSelect={() => setEditing("outcome")}>
                <CircleCheck aria-hidden="true" />
                {goal.outcome === null ? "Encerrar" : "Mudar resultado"}
              </DropdownMenuItem>
            ) : null}
            <DropdownMenuItem
              variant="destructive"
              onSelect={() => setConfirmDelete(true)}
            >
              <Trash2 aria-hidden="true" />
              Apagar
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <GoalWeeks
          firstWeek={goal.firstWeek}
          registered={goal.checkIns.map((item) => item.week)}
          currentWeek={isRunning ? week : null}
        />
        {goal.outcome ? (
          <p className="font-bold">{GOAL_OUTCOME_LABELS[goal.outcome]}</p>
        ) : week === null ? (
          <p>Começa em 1º de {calendar.name}.</p>
        ) : null}
      </div>

      {editing === "outcome" ? (
        <OutcomePicker
          goalId={goal.id}
          question="Como terminou?"
          onClosed={stopEditing}
        />
      ) : isRunning && (!thisWeek || editing === "week") ? (
        <CheckInForm
          calendar={calendar}
          note={thisWeek?.note}
          isPrimary={isPrimary}
          onSaved={stopEditing}
          onCancel={thisWeek ? stopEditing : undefined}
        />
      ) : isRunning && isLastWeek ? (
        <OutcomePicker goalId={goal.id} question="Como terminou?" />
      ) : goal.outcome === "done" ? (
        <Button variant="secondary" className="h-11" onClick={handleShare}>
          <Megaphone aria-hidden="true" />
          Contar em um post
        </Button>
      ) : null}

      <GoalNotes
        checkIns={
          editing === "week"
            ? goal.checkIns.filter((item) => item !== thisWeek)
            : goal.checkIns
        }
      >
        {isRunning && thisWeek && editing !== "week" ? (
          <button
            type="button"
            aria-label="Editar o registro desta semana"
            onClick={() => setEditing("week")}
            className={`${ICON_BUTTON} -my-2 -mr-2`}
          >
            <Pencil className="size-4" aria-hidden="true" />
          </button>
        ) : null}
      </GoalNotes>

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="Apagar a meta?"
        description="Os registros somem junto e a dupla termina."
        confirmLabel="Apagar"
        onConfirm={() =>
          run(
            () => deleteGoalAction({ goalId: goal.id }),
            () => ({ message: "Meta apagada.", mood: "idle" })
          )
        }
        returnFocusRef={menuRef}
      />
    </div>
  );
}
