import type { GoalOutcome } from "@/db/constants";
import {
  goalMonth,
  goalWeek,
  monthName,
  openGoalMonths,
  shiftMonth,
  weekEndDay,
} from "@/lib/goal-month";
import {
  type ClientAuthorSummary,
  resolveAvatarUrls,
} from "@/lib/presentation";
import type { RuntimeContext } from "@/lib/runtime";
import {
  type ClubGoal,
  getGoalBoard,
  type GoalMember,
  type GoalView,
  listClubGoals,
  listPastGoals,
  pickGoalMonth,
} from "@/modules/goals";

const CLUB_GOALS_PER_PAGE = 20;

export interface ClientGoalMember extends ClientAuthorSummary {
  userId: string;
  handle: string;
  displayName: string;
}

export interface GoalCalendar {
  month: string;
  /** "janeiro" */
  name: string;
  /** Nula quando o mes ainda nao comecou. */
  week: number | null;
  /** Ultimo dia da semana atual. */
  weekEndsOn: number;
}

export interface ClientInvite {
  id: string;
  member: ClientGoalMember;
  body: string;
}

export interface ClientGoalBoard {
  mine: GoalView | null;
  partner: { member: ClientGoalMember; goal: GoalView | null } | null;
  invites: ClientInvite[];
  sentInvite: { id: string; member: ClientGoalMember } | null;
}

export type ClientClubGoal = Omit<ClubGoal, "member"> & {
  member: ClientGoalMember;
};

export interface ClientPastGoal {
  id: string;
  /** "dezembro de 2026" */
  monthName: string;
  body: string;
  outcome: GoalOutcome | null;
  partnerName: string | null;
}

/** Tudo o que a pagina de metas mostra, pronto para o navegador. */
export async function loadGoalPage(
  { db, mediaStorage }: Pick<RuntimeContext, "db" | "mediaStorage">,
  userId: string,
  requested: { month: string; page: number },
  now: Date = new Date()
) {
  const openMonths = openGoalMonths(now);
  const month =
    openMonths.find((option) => option === requested.month) ??
    (await pickGoalMonth(db, userId, now));
  const [board, past] = await Promise.all([
    getGoalBoard(db, userId, month),
    listPastGoals(db, userId, now),
  ]);
  const canInvite = Boolean(
    board.mine && !board.mine.outcome && !board.partner && !board.sentInvite
  );
  const club = await listClubGoals(db, userId, {
    month,
    freeFirst: canInvite,
    limit: CLUB_GOALS_PER_PAGE,
    offset: (requested.page - 1) * CLUB_GOALS_PER_PAGE,
  });

  const members = [
    board.partner?.member,
    board.sentInvite?.member,
    ...board.invites.map((invite) => invite.member),
    ...club.items.map((goal) => goal.member),
  ];
  const avatars = await resolveAvatarUrls(
    { db, mediaStorage },
    members.map((member) => member?.avatarMediaId)
  );
  const toClient = ({
    avatarMediaId,
    ...member
  }: GoalMember): ClientGoalMember => ({
    ...member,
    avatarUrl: avatarMediaId ? (avatars.get(avatarMediaId) ?? null) : null,
  });

  const isRunning = month === goalMonth(now);
  const calendar: GoalCalendar = {
    month,
    name: monthName(month, now),
    week: isRunning ? goalWeek(now) : null,
    weekEndsOn: weekEndDay(month, isRunning ? goalWeek(now) : 1),
  };
  const clientBoard: ClientGoalBoard = {
    mine: board.mine,
    partner: board.partner && {
      member: toClient(board.partner.member),
      goal: board.partner.goal,
    },
    invites: board.invites.map((invite) => ({
      ...invite,
      member: toClient(invite.member),
    })),
    sentInvite: board.sentInvite && {
      id: board.sentInvite.id,
      member: toClient(board.sentInvite.member),
    },
  };
  const lastMonth = shiftMonth(goalMonth(now), -1);
  const toPast = (goal: (typeof past)[number]): ClientPastGoal => ({
    id: goal.id,
    monthName: monthName(goal.month, now),
    body: goal.body,
    outcome: goal.outcome,
    partnerName: goal.partnerName,
  });
  const unclosed = past.find(
    (goal) => goal.month === lastMonth && !goal.outcome
  );

  return {
    months: openMonths.map((option) => ({
      month: option,
      name: monthName(option, now),
    })),
    calendar,
    board: clientBoard,
    canInvite,
    clubGoals: club.items.map(
      (goal): ClientClubGoal => ({ ...goal, member: toClient(goal.member) })
    ),
    hasMoreClubGoals: club.hasMore,
    /** A do mes passado, enquanto ninguem disse como terminou. */
    unclosed: unclosed ? toPast(unclosed) : null,
    pastGoals: past.filter((goal) => goal !== unclosed).map(toPast),
  };
}
