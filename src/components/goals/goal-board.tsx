"use client";

import { useRef, useState } from "react";
import { answerInviteAction } from "@/app/(club)/metas/actions";
import { MemberAvatar } from "@/components/club/member-avatar";
import { Button } from "@/components/ui/button";
import type {
  ClientGoalBoard,
  ClientInvite,
  GoalCalendar,
} from "@/lib/goal-view";
import type { ClientAuthorSummary } from "@/lib/presentation";
import { GoalForm } from "./goal-form";
import { OwnGoal } from "./own-goal";
import { FindPartner, PartnerGoal } from "./partner-goal";
import { useGoalAction } from "./use-goal-action";

function Invite({
  invite,
  calendar,
  isPrimary,
  onAcceptWithoutGoal,
}: {
  invite: ClientInvite;
  calendar: GoalCalendar;
  isPrimary: boolean;
  /** Presente quando falta criar a propria meta antes. */
  onAcceptWithoutGoal?: () => void;
}) {
  const { isPending, run } = useGoalAction();
  const { member } = invite;
  const name = member.displayName;
  const answer = (accept: boolean) =>
    run(
      () => answerInviteAction({ inviteId: invite.id, accept }),
      () =>
        accept
          ? {
              message: `Você e ${name} são dupla em ${calendar.name}.`,
              mood: "happy",
            }
          : { message: "Convite recusado.", mood: "idle" }
    );

  return (
    <li className="flex items-start gap-3 rounded-3xl bg-accent p-4 text-accent-foreground sm:p-5">
      <MemberAvatar author={member} fallbackSeed={member.userId} />
      <div className="min-w-0 flex-1 space-y-3">
        <p className="leading-snug">
          <strong>{name}</strong> convidou você para a dupla. A meta é:
          <strong className="mt-1 block font-heading text-xl leading-tight font-extrabold wrap-anywhere">
            {invite.body}
          </strong>
        </p>
        <div className="flex gap-2">
          <Button
            variant={isPrimary ? "default" : "outline"}
            disabled={isPending}
            onClick={onAcceptWithoutGoal ?? (() => answer(true))}
            className="h-11"
          >
            Aceitar
          </Button>
          <Button
            variant="ghost"
            disabled={isPending}
            onClick={() => answer(false)}
            className="h-11 hover:bg-foreground/8"
          >
            Recusar
          </Button>
        </div>
      </div>
    </li>
  );
}

/** A meta da pessoa e a da dupla, no mesmo quadro. */
export function GoalBoard({
  board,
  calendar,
  viewer,
}: {
  board: ClientGoalBoard;
  calendar: GoalCalendar;
  viewer: { id: string; author: ClientAuthorSummary };
}) {
  const [accepting, setAccepting] = useState<ClientInvite | null>(null);
  const fieldRef = useRef<HTMLInputElement | null>(null);
  const { mine, partner, invites, sentInvite } = board;
  const isAccepting =
    accepting !== null && invites.some((invite) => invite.id === accepting.id);

  return (
    <div className="space-y-4">
      {invites.length > 0 ? (
        <ul aria-label="Convites" className="space-y-3">
          {invites.map((invite) => (
            <Invite
              key={invite.id}
              invite={invite}
              calendar={calendar}
              // Com dois convites, nenhum vale mais que o outro.
              isPrimary={invites.length === 1 && !isAccepting}
              onAcceptWithoutGoal={
                mine
                  ? undefined
                  : () => {
                      setAccepting(invite);
                      fieldRef.current?.focus();
                    }
              }
            />
          ))}
        </ul>
      ) : null}

      <div className="divide-y divide-foreground/12 rounded-3xl bg-muted px-4 *:py-5 sm:px-6 sm:*:py-6">
        {mine ? (
          <OwnGoal
            key={mine.id}
            goal={mine}
            calendar={calendar}
            viewer={viewer}
            isPrimary={invites.length === 0}
          />
        ) : (
          <GoalForm
            key={calendar.month}
            month={calendar.month}
            monthName={calendar.name}
            accepting={
              isAccepting
                ? { inviteId: accepting.id, name: accepting.member.displayName }
                : undefined
            }
            isPrimary={invites.length === 0 || isAccepting}
            fieldRef={fieldRef}
          />
        )}
        {partner ? (
          <PartnerGoal partner={partner} calendar={calendar} />
        ) : mine && !mine.outcome ? (
          <FindPartner calendar={calendar} sentInvite={sentInvite} />
        ) : null}
      </div>
    </div>
  );
}
