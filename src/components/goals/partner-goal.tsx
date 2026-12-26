"use client";

import { useRef, useState } from "react";
import { Ellipsis, Flag, Mail, UserMinus } from "lucide-react";
import {
  cancelInviteAction,
  invitePartnerAction,
  leavePairAction,
} from "@/app/(club)/metas/actions";
import { ConfirmDialog } from "@/components/club/confirm-dialog";
import { MemberAvatar } from "@/components/club/member-avatar";
import { MemberPicker } from "@/components/club/member-picker";
import { ReportInline } from "@/components/club/report-inline";
import Link from "@/components/link";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { GOAL_OUTCOME_LABELS } from "@/db/constants";
import type { ClientGoalBoard, GoalCalendar } from "@/lib/goal-view";
import { GoalNotes } from "./goal-notes";
import { GoalWeeks } from "./goal-weeks";
import { useGoalAction } from "./use-goal-action";

/** Convida e conta o que aconteceu. Usado no campo e na lista do clube. */
export function useInvite({ month, name }: Pick<GoalCalendar, "month" | "name">) {
  const { isPending, run } = useGoalAction();
  return {
    isPending,
    invite: (member: { userId: string; displayName: string | null }) => {
      const who = member.displayName ?? "essa pessoa";
      run(
        () => invitePartnerAction({ memberId: member.userId, month }),
        (data) =>
          data?.status === "paired"
            ? { message: `Você e ${who} são dupla em ${name}.`, mood: "happy" }
            : { message: `Convite enviado para ${who}.`, mood: "happy" }
      );
    },
  };
}

export function FindPartner({
  calendar,
  sentInvite,
}: {
  calendar: GoalCalendar;
  sentInvite: ClientGoalBoard["sentInvite"];
}) {
  const { invite } = useInvite(calendar);
  const { isPending, run } = useGoalAction();

  if (sentInvite) {
    return (
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <MemberAvatar
          author={sentInvite.member}
          fallbackSeed={sentInvite.member.userId}
        />
        <p className="min-w-0 flex-1 leading-snug">
          <strong>{sentInvite.member.displayName}</strong> ainda não respondeu
          ao seu convite.
        </p>
        <Button
          variant="ghost"
          disabled={isPending}
          onClick={() =>
            run(
              () => cancelInviteAction({ inviteId: sentInvite.id }),
              () => ({ message: "Convite cancelado.", mood: "idle" })
            )
          }
          className="h-11"
        >
          Cancelar convite
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <h2 className="text-lg font-extrabold">Quem vai acompanhar você?</h2>
      <MemberPicker label="Convidar uma pessoa" onPick={invite} />
    </div>
  );
}

export function PartnerGoal({
  partner: { member, goal },
  calendar,
}: {
  partner: NonNullable<ClientGoalBoard["partner"]>;
  calendar: GoalCalendar;
}) {
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [isReporting, setIsReporting] = useState(false);
  const menuRef = useRef<HTMLButtonElement | null>(null);
  const { run } = useGoalAction();
  const name = member.displayName;

  return (
    <div className="space-y-5">
      <div className="flex items-start gap-3">
        <MemberAvatar author={member} fallbackSeed={member.userId} />
        <div className="min-w-0 flex-1">
          <p className="leading-snug">
            <Link
              href={`/membros/${member.handle}`}
              className="rounded-sm outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring"
            >
              {name}
            </Link>
          </p>
          <h2 className="text-2xl leading-tight font-extrabold wrap-anywhere">
            {goal ? goal.body : "Fora do Grupinho agora"}
          </h2>
        </div>
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger
            ref={menuRef}
            aria-label="Opções da dupla"
            className="-mt-1 -mr-2 flex size-11 shrink-0 items-center justify-center rounded-full outline-none hover:bg-foreground/8 focus-visible:ring-[3px] focus-visible:ring-ring"
          >
            <Ellipsis className="size-5" aria-hidden="true" />
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem onSelect={() => setConfirmLeave(true)}>
              <UserMinus aria-hidden="true" />
              Sair da dupla
            </DropdownMenuItem>
            {goal ? (
              <DropdownMenuItem onSelect={() => setIsReporting(true)}>
                <Flag aria-hidden="true" />
                Denunciar
              </DropdownMenuItem>
            ) : null}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {goal ? (
        <>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <GoalWeeks
              firstWeek={goal.firstWeek}
              registered={goal.checkIns.map((item) => item.week)}
              currentWeek={goal.outcome ? null : calendar.week}
            />
            {goal.outcome ? (
              <p className="font-bold">{GOAL_OUTCOME_LABELS[goal.outcome]}</p>
            ) : null}
          </div>
          {isReporting ? (
            <ReportInline
              targetType="goal"
              targetId={goal.id}
              onClose={() => setIsReporting(false)}
            />
          ) : null}
          <GoalNotes checkIns={goal.checkIns} />
          <Button variant="secondary" className="h-11" asChild>
            <Link href={`/mensagens/${member.handle}`}>
              <Mail aria-hidden="true" />
              Mandar mensagem
            </Link>
          </Button>
        </>
      ) : null}

      <ConfirmDialog
        open={confirmLeave}
        onOpenChange={setConfirmLeave}
        title="Sair da dupla?"
        description={`A sua meta continua, e você pode convidar outra pessoa. ${name} recebe um aviso.`}
        confirmLabel="Sair"
        onConfirm={() =>
          run(
            () => leavePairAction({ month: calendar.month }),
            () => ({ message: "Você saiu da dupla.", mood: "idle" })
          )
        }
        returnFocusRef={menuRef}
      />
    </div>
  );
}
