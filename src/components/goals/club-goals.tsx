"use client";

import { useState } from "react";
import { Ellipsis, Flag } from "lucide-react";
import { MemberAvatar } from "@/components/club/member-avatar";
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
import type { ClientClubGoal, GoalCalendar } from "@/lib/goal-view";
import { GoalWeeks } from "./goal-weeks";
import { useInvite } from "./partner-goal";

export function ClubGoals({
  goals,
  calendar,
  canInvite,
}: {
  goals: readonly ClientClubGoal[];
  calendar: GoalCalendar;
  /** Quem tem meta e esta sem dupla pode convidar daqui. */
  canInvite: boolean;
}) {
  const { isPending, invite } = useInvite(calendar);
  const [reportingId, setReportingId] = useState<string | null>(null);

  return (
    <ul className="space-y-5">
      {goals.map(({ id, member, ...goal }) => (
        <li key={id}>
          <div className="flex items-start gap-3">
            <MemberAvatar author={member} fallbackSeed={member.userId} />
            <div className="min-w-0 flex-1">
              <p className="leading-snug">
                <Link
                  href={`/membros/${member.handle}`}
                  className="rounded-sm outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring"
                >
                  {member.displayName}
                </Link>
                <strong className="block font-heading text-xl leading-tight font-extrabold wrap-anywhere">
                  {goal.body}
                </strong>
              </p>
              <div className="mt-2 flex min-h-11 flex-wrap items-center gap-x-3">
                <GoalWeeks
                  size="sm"
                  firstWeek={goal.firstWeek}
                  registered={goal.weeks}
                  currentWeek={goal.outcome ? null : calendar.week}
                />
                {goal.outcome ? (
                  <span className="text-sm font-bold">
                    {GOAL_OUTCOME_LABELS[goal.outcome]}
                  </span>
                ) : null}
                {canInvite && goal.isFree ? (
                  <Button
                    variant="secondary"
                    disabled={isPending}
                    onClick={() => invite(member)}
                    aria-label={`Convidar ${member.displayName}`}
                    className="ml-auto h-11"
                  >
                    Convidar
                  </Button>
                ) : null}
              </div>
            </div>
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger
                aria-label={`Opções da meta de ${member.displayName}`}
                className="-mt-2 -mr-2 flex size-11 shrink-0 items-center justify-center rounded-full outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring"
              >
                <Ellipsis className="size-5" aria-hidden="true" />
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                <DropdownMenuItem onSelect={() => setReportingId(id)}>
                  <Flag aria-hidden="true" />
                  Denunciar
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
          {reportingId === id ? (
            <ReportInline
              targetType="goal"
              targetId={id}
              onClose={() => setReportingId(null)}
            />
          ) : null}
        </li>
      ))}
    </ul>
  );
}
