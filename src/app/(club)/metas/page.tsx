import type { Metadata } from "next";
import { PageTitle } from "@/components/club/page-title";
import { UnderlineTabs } from "@/components/club/underline-tabs";
import { ClubGoals } from "@/components/goals/club-goals";
import { GoalBoard } from "@/components/goals/goal-board";
import { OutcomePicker } from "@/components/goals/outcome-picker";
import Link from "@/components/link";
import { Button } from "@/components/ui/button";
import { GOAL_OUTCOME_LABELS } from "@/db/constants";
import { loadGoalPage } from "@/lib/goal-view";
import { serializeProfilesForClient } from "@/lib/presentation";
import { getRuntimeContext } from "@/lib/runtime";
import { readPage, readParam, type SearchParams } from "@/lib/search-params";
import { requireCardholderOrRedirect } from "@/lib/server-guards";
import { getProfileByUserId } from "@/modules/identity";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Metas",
};

const capitalize = (text: string) => text[0]!.toUpperCase() + text.slice(1);

export default async function GoalsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const [query, runtime] = await Promise.all([
    searchParams,
    getRuntimeContext(),
  ]);
  const { user } = await requireCardholderOrRedirect("/metas", runtime);
  const page = readPage(query.pagina);
  const [view, profile] = await Promise.all([
    loadGoalPage(runtime, user.id, { month: readParam(query.mes), page }),
    getProfileByUserId(runtime.db, user.id),
  ]);
  const [viewer] = profile
    ? await serializeProfilesForClient(runtime, [profile])
    : [];
  const { months, calendar, board, unclosed, clubGoals, pastGoals } = view;

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6">
      <div className="space-y-4">
        <PageTitle
          title={months.length > 1 ? "Metas" : `Metas de ${calendar.name}`}
        />
        {months.length > 1 ? (
          <UnderlineTabs
            label="Mês"
            tabs={months.map((option) => ({
              href: `/metas?mes=${option.month}`,
              label: capitalize(option.name),
              active: option.month === calendar.month,
            }))}
          />
        ) : null}
        {!board.mine && !board.partner && board.invites.length === 0 ? (
          <p className="text-muted-foreground">
            Escolha uma meta para o mês e convide alguém para acompanhar.
          </p>
        ) : null}
      </div>

      {unclosed ? (
        <section
          aria-labelledby="unclosed-goal"
          className="space-y-4 rounded-3xl bg-accent p-4 text-accent-foreground sm:p-6"
        >
          <h2
            id="unclosed-goal"
            className="text-xl leading-tight font-extrabold wrap-anywhere"
          >
            {unclosed.body}
          </h2>
          <OutcomePicker
            goalId={unclosed.id}
            question={`Como terminou a sua meta de ${unclosed.monthName}?`}
          />
        </section>
      ) : null}

      <GoalBoard
        key={calendar.month}
        board={board}
        calendar={calendar}
        viewer={{
          id: user.id,
          author: viewer ?? { handle: null, displayName: null, avatarUrl: null },
        }}
      />

      {clubGoals.length > 0 ? (
        <section aria-labelledby="club-goals" className="space-y-4">
          <h2 id="club-goals" className="text-lg font-extrabold">
            Metas dos membros
          </h2>
          <ClubGoals
            goals={clubGoals}
            calendar={calendar}
            canInvite={view.canInvite}
          />
          {view.hasMoreClubGoals ? (
            <Button variant="secondary" className="h-11" asChild>
              <Link href={`/metas?mes=${calendar.month}&pagina=${page + 1}`}>
                Ver mais metas
              </Link>
            </Button>
          ) : null}
        </section>
      ) : null}

      {pastGoals.length > 0 ? (
        <section aria-labelledby="past-goals" className="space-y-3">
          <h2 id="past-goals" className="text-lg font-extrabold">
            Suas metas anteriores
          </h2>
          <ul className="space-y-4">
            {pastGoals.map((goal) => (
              <li key={goal.id} className="leading-snug">
                <strong className="block wrap-anywhere">{goal.body}</strong>
                <span className="text-sm text-muted-foreground">
                  {capitalize(goal.monthName)}
                  {goal.partnerName ? `, com ${goal.partnerName}` : null}.{" "}
                  {goal.outcome
                    ? `${GOAL_OUTCOME_LABELS[goal.outcome]}.`
                    : "Sem resultado."}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
