"use client";

import { type FormEvent, type RefObject, useId, useState } from "react";
import { saveGoalAction } from "@/app/(club)/metas/actions";
import { LimitRing } from "@/components/club/limit-ring";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { GOAL_MAX, type GoalVisibility } from "@/db/constants";
import { useGoalAction } from "./use-goal-action";

const VISIBILITIES: readonly {
  value: GoalVisibility;
  label: string;
  hint?: string;
}[] = [
  { value: "pair", label: "Só a minha dupla" },
  {
    value: "club",
    label: "Todos os membros",
    hint: "Se você estiver sem dupla, podem convidar você.",
  },
];

export function GoalForm({
  month,
  monthName,
  goal,
  accepting,
  isPrimary = true,
  fieldRef,
  onSaved,
  onCancel,
}: {
  month: string;
  monthName: string;
  /** A meta a editar. Sem ela, o formulario cria uma. */
  goal?: { body: string; visibility: GoalVisibility };
  /** Convite que so pode ser aceito com a meta criada. */
  accepting?: { inviteId: string; name: string };
  isPrimary?: boolean;
  fieldRef?: RefObject<HTMLInputElement | null>;
  onSaved?: () => void;
  onCancel?: () => void;
}) {
  const id = useId();
  const [body, setBody] = useState(goal?.body ?? "");
  const [visibility, setVisibility] = useState<GoalVisibility>(
    goal?.visibility ?? "pair"
  );
  const { isPending, run } = useGoalAction();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    run(
      () =>
        saveGoalAction({
          month,
          body,
          visibility,
          acceptInviteId: accepting?.inviteId,
        }),
      () => {
        onSaved?.();
        return accepting
          ? {
              message: `Você e ${accepting.name} são dupla em ${monthName}.`,
              mood: "happy",
            }
          : undefined;
      }
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="space-y-2">
        <Label htmlFor={`${id}-body`} className="text-lg font-extrabold">
          Qual é a sua meta de {monthName}?
        </Label>
        <div className="relative">
          <Input
            id={`${id}-body`}
            ref={fieldRef}
            value={body}
            onChange={(event) => setBody(event.target.value)}
            placeholder="Fechar dois clientes"
            maxLength={GOAL_MAX}
            autoComplete="off"
            required
            className="h-12 bg-background pr-12 md:text-base"
          />
          <LimitRing
            length={body.length}
            max={GOAL_MAX}
            className="absolute top-1.5 right-1.5"
          />
        </div>
      </div>

      <fieldset>
        <legend className="text-sm font-medium">Quem pode ver</legend>
        <div className="mt-1">
          {VISIBILITIES.map((option) => (
            <label
              key={option.value}
              className="flex min-h-11 cursor-pointer items-center gap-3 py-1.5"
            >
              <input
                type="radio"
                name={`${id}-visibility`}
                value={option.value}
                checked={visibility === option.value}
                onChange={() => setVisibility(option.value)}
                className="size-5 shrink-0 accent-primary outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
              />
              <span className="leading-snug">
                {option.label}
                {option.hint ? (
                  <span className="block text-sm text-muted-foreground">
                    {option.hint}
                  </span>
                ) : null}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="flex gap-2">
        <Button
          type="submit"
          size="lg"
          variant={isPrimary ? "default" : "secondary"}
          disabled={isPending || !body.trim()}
        >
          {goal
            ? "Salvar"
            : accepting
              ? "Criar meta e aceitar"
              : "Criar meta"}
        </Button>
        {onCancel ? (
          <Button type="button" size="lg" variant="ghost" onClick={onCancel}>
            Cancelar
          </Button>
        ) : null}
      </div>
    </form>
  );
}
