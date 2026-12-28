"use client";

import { type FormEvent, useId, useState } from "react";
import { checkInAction } from "@/app/(club)/metas/actions";
import { LimitRing } from "@/components/club/limit-ring";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { CHECK_IN_MAX } from "@/db/constants";
import type { GoalCalendar } from "@/lib/goal-view";
import { useGoalAction } from "./use-goal-action";

export function CheckInForm({
  calendar,
  note: savedNote,
  isPrimary,
  onSaved,
  onCancel,
}: {
  calendar: GoalCalendar;
  /** O registro desta semana, quando ja existe. */
  note?: string;
  isPrimary: boolean;
  onSaved: () => void;
  onCancel?: () => void;
}) {
  const id = useId();
  const [note, setNote] = useState(savedNote ?? "");
  const { isPending, run } = useGoalAction();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    run(
      () => checkInAction({ note }),
      () => {
        onSaved();
        return { message: "Semana registrada.", mood: "happy" };
      }
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <Label htmlFor={id} className="leading-snug">
        O que andou nesta semana, até o dia {calendar.weekEndsOn}?
      </Label>
      <div className="relative">
        <Textarea
          id={id}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder="Mandei três propostas e marquei uma conversa."
          maxLength={CHECK_IN_MAX}
          autoFocus={savedNote !== undefined}
          required
          className="bg-background md:text-base"
        />
        <LimitRing
          length={note.length}
          max={CHECK_IN_MAX}
          className="absolute right-1.5 bottom-1.5"
        />
      </div>
      <div className="flex gap-2">
        <Button
          type="submit"
          variant={isPrimary ? "default" : "secondary"}
          disabled={isPending || !note.trim()}
          className="h-11"
        >
          {savedNote === undefined ? "Registrar semana" : "Salvar"}
        </Button>
        {onCancel ? (
          <Button
            type="button"
            variant="ghost"
            onClick={onCancel}
            className="h-11"
          >
            Cancelar
          </Button>
        ) : null}
      </div>
    </form>
  );
}
