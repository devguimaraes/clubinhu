import {
  and,
  desc,
  eq,
  gte,
  inArray,
  isNotNull,
  isNull,
  lt,
  ne,
  notExists,
  or,
  sql,
} from "drizzle-orm";
import { z } from "zod";
import type { Database } from "@/db";
import {
  CHECK_IN_MAX,
  GOAL_MAX,
  GOAL_VISIBILITIES,
  type GoalOutcome,
  type GoalVisibility,
} from "@/db/constants";
import { notSuspended } from "@/db/filters";
import { goalCheckIns, goalPairs, goals } from "@/db/schema";
import {
  firstGoalWeek,
  goalMonth,
  goalWeek,
  openGoalMonths,
  shiftMonth,
} from "@/lib/goal-month";
import { findActiveMembers } from "@/modules/identity";
import { isBlockedBetween } from "@/modules/messages";
import { GoalError } from "./errors";

export { GoalError, type GoalErrorCode } from "./errors";

const PAST_GOALS_MAX = 12;

export const goalInputSchema = z.object({
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/),
  body: z
    .string()
    .trim()
    .min(1, "Escreva a sua meta.")
    .max(GOAL_MAX, `A meta pode ter no máximo ${GOAL_MAX} caracteres.`),
  visibility: z.enum(GOAL_VISIBILITIES),
});

const noteSchema = z
  .string()
  .trim()
  .min(1, "Conte o que andou nesta semana.")
  .max(CHECK_IN_MAX, `O registro pode ter no máximo ${CHECK_IN_MAX} caracteres.`);

export interface GoalMember {
  userId: string;
  handle: string;
  displayName: string;
  avatarMediaId: string | null;
}

export interface GoalView {
  id: string;
  body: string;
  visibility: GoalVisibility;
  outcome: GoalOutcome | null;
  /** Quem comecou no meio do mes nao deve as semanas de antes. */
  firstWeek: number;
  /** Da semana mais nova para a mais antiga. */
  checkIns: { week: number; note: string }[];
}

export interface GoalBoard {
  mine: GoalView | null;
  partner: {
    member: GoalMember;
    /** Nula quando a conta da pessoa esta suspensa. */
    goal: GoalView | null;
  } | null;
  /** Convites que chegaram, do mais antigo para o mais novo. */
  invites: { id: string; member: GoalMember; body: string }[];
  sentInvite: { id: string; member: GoalMember } | null;
}

export interface ClubGoal {
  id: string;
  member: GoalMember;
  body: string;
  outcome: GoalOutcome | null;
  firstWeek: number;
  weeks: number[];
  /** Sem dupla e ainda em andamento: da para convidar. */
  isFree: boolean;
}

export interface PastGoal {
  id: string;
  month: string;
  body: string;
  outcome: GoalOutcome | null;
  partnerName: string | null;
}

const isPending = and(isNull(goalPairs.acceptedAt), isNull(goalPairs.endedAt));
const isActive = and(
  isNotNull(goalPairs.acceptedAt),
  isNull(goalPairs.endedAt)
);
const involves = (userId: string) =>
  or(eq(goalPairs.inviterId, userId), eq(goalPairs.inviteeId, userId));

function parse<Schema extends z.ZodType>(
  schema: Schema,
  value: unknown,
  fallback: string
): z.output<Schema> {
  const parsed = schema.safeParse(value);
  if (!parsed.success) {
    throw new GoalError(
      "VALIDATION_ERROR",
      400,
      parsed.error.issues[0]?.message ?? fallback
    );
  }
  return parsed.data;
}

function assertOpenMonth(month: string, now: Date): void {
  if (!openGoalMonths(now).includes(month)) {
    throw new GoalError(
      "VALIDATION_ERROR",
      400,
      "As metas deste mês não estão abertas."
    );
  }
}

async function findGoal(db: Database, userId: string, month: string) {
  const [goal] = await db
    .select()
    .from(goals)
    .where(and(eq(goals.userId, userId), eq(goals.month, month)))
    .limit(1);
  return goal ?? null;
}

async function requireOpenGoal(
  db: Database,
  userId: string,
  month: string,
  missing: string
) {
  const goal = await findGoal(db, userId, month);
  if (!goal) {
    throw new GoalError("VALIDATION_ERROR", 400, missing);
  }
  if (goal.outcome) {
    throw new GoalError("CONFLICT", 409, "Esta meta já terminou.");
  }
  return goal;
}

/** Cria a meta do mes ou muda a que ja existe, enquanto ela nao termina. */
export async function saveGoal(
  db: Database,
  userId: string,
  rawInput: z.input<typeof goalInputSchema>,
  now: Date = new Date()
): Promise<void> {
  const { month, body, visibility } = parse(
    goalInputSchema,
    rawInput,
    "Confira a meta."
  );
  assertOpenMonth(month, now);
  if (!(await findActiveMembers(db, [userId])).has(userId)) {
    throw new GoalError(
      "FORBIDDEN",
      403,
      "Faça a sua carteirinha antes de criar a meta."
    );
  }
  const [saved] = await db
    .insert(goals)
    .values({
      id: crypto.randomUUID(),
      userId,
      month,
      body,
      visibility,
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: [goals.userId, goals.month],
      set: { body, visibility, updatedAt: now },
      setWhere: isNull(goals.outcome),
    })
    .returning({ id: goals.id });
  if (!saved) {
    throw new GoalError("CONFLICT", 409, "Esta meta já terminou.");
  }
}

const endActivePair = (
  db: Database,
  userId: string,
  month: string,
  now: Date
) =>
  db
    .update(goalPairs)
    .set({ endedAt: now, endedById: userId })
    .where(and(eq(goalPairs.month, month), isActive, involves(userId)));

/** Sem meta nao ha dupla. Sem `userId`, vale para qualquer pessoa (denuncia). */
export async function removeGoal(
  db: Database,
  goalId: string,
  userId?: string,
  now: Date = new Date()
): Promise<boolean> {
  const [goal] = await db
    .select({ userId: goals.userId, month: goals.month })
    .from(goals)
    .where(
      and(eq(goals.id, goalId), userId ? eq(goals.userId, userId) : undefined)
    )
    .limit(1);
  if (!goal) {
    return false;
  }
  await db.batch([
    endActivePair(db, goal.userId, goal.month, now),
    db
      .delete(goalPairs)
      .where(
        and(
          eq(goalPairs.inviterId, goal.userId),
          eq(goalPairs.month, goal.month),
          isPending
        )
      ),
    db.delete(goals).where(eq(goals.id, goalId)),
  ]);
  return true;
}

export async function deleteOwnGoal(
  db: Database,
  userId: string,
  goalId: string
): Promise<void> {
  if (!(await removeGoal(db, goalId, userId))) {
    throw new GoalError("NOT_FOUND", 404, "Meta não encontrada.");
  }
}

/** Um registro por semana: escrever de novo na mesma semana corrige o texto. */
export async function checkIn(
  db: Database,
  userId: string,
  rawNote: string,
  now: Date = new Date()
): Promise<void> {
  const note = parse(noteSchema, rawNote, "Confira o registro.");
  const goal = await requireOpenGoal(
    db,
    userId,
    goalMonth(now),
    "Crie a sua meta antes de registrar a semana."
  );
  await db
    .insert(goalCheckIns)
    .values({
      goalId: goal.id,
      week: goalWeek(now),
      note,
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: [goalCheckIns.goalId, goalCheckIns.week],
      set: { note, updatedAt: now },
    });
}

/** Da para dizer como terminou a qualquer momento do mes e durante o seguinte. */
export async function closeGoal(
  db: Database,
  userId: string,
  goalId: string,
  outcome: GoalOutcome,
  now: Date = new Date()
): Promise<void> {
  const current = goalMonth(now);
  const [closed] = await db
    .update(goals)
    .set({
      outcome,
      // Mudar de ideia nao avisa a dupla de novo.
      closedAt: sql`coalesce(${goals.closedAt}, ${now.getTime()})`,
      updatedAt: now,
    })
    .where(
      and(
        eq(goals.id, goalId),
        eq(goals.userId, userId),
        inArray(goals.month, [shiftMonth(current, -1), current])
      )
    )
    .returning({ id: goals.id });
  if (!closed) {
    throw new GoalError("NOT_FOUND", 404, "Meta não encontrada.");
  }
}

/** Convida, ou fecha a dupla na hora quando o convite do outro ja existia. */
export async function invitePartner(
  db: Database,
  userId: string,
  { memberId, month }: { memberId: string; month: string },
  now: Date = new Date()
): Promise<"invited" | "paired"> {
  if (memberId === userId) {
    throw new GoalError(
      "VALIDATION_ERROR",
      400,
      "Escolha outra pessoa para a dupla."
    );
  }
  assertOpenMonth(month, now);
  const [, active, blocked, rows] = await Promise.all([
    requireOpenGoal(
      db,
      userId,
      month,
      "Crie a sua meta antes de convidar alguém."
    ),
    findActiveMembers(db, [memberId]),
    isBlockedBetween(db, userId, memberId),
    db
      .select()
      .from(goalPairs)
      .where(
        and(
          eq(goalPairs.month, month),
          isNull(goalPairs.endedAt),
          or(involves(userId), involves(memberId))
        )
      ),
  ]);
  if (!active.has(memberId)) {
    throw new GoalError(
      "NOT_FOUND",
      404,
      "Esta pessoa não está no Grupinho agora."
    );
  }
  if (blocked) {
    throw new GoalError(
      "FORBIDDEN",
      403,
      "Não dá para convidar esta pessoa."
    );
  }
  const has = (row: (typeof rows)[number], id: string) =>
    row.inviterId === id || row.inviteeId === id;
  const taken = rows.filter((row) => row.acceptedAt !== null);
  if (taken.some((row) => has(row, userId))) {
    throw new GoalError("CONFLICT", 409, "Você já tem dupla neste mês.");
  }
  if (taken.some((row) => has(row, memberId))) {
    throw new GoalError(
      "CONFLICT",
      409,
      "Esta pessoa já tem dupla neste mês."
    );
  }
  const waiting = rows.find(
    (row) => row.inviterId === memberId && row.inviteeId === userId
  );
  if (waiting) {
    await answerInvite(db, userId, { inviteId: waiting.id, accept: true }, now);
    return "paired";
  }
  if (rows.some((row) => row.inviterId === userId)) {
    throw new GoalError(
      "CONFLICT",
      409,
      "Cancele o convite que você já mandou antes de chamar outra pessoa."
    );
  }
  const [created] = await db
    .insert(goalPairs)
    .values({
      id: crypto.randomUUID(),
      month,
      inviterId: userId,
      inviteeId: memberId,
      createdAt: now,
    })
    .onConflictDoNothing()
    .returning({ id: goalPairs.id });
  if (!created) {
    // Quem recusou ou saiu nao recebe outro convite da mesma pessoa no mes.
    throw new GoalError(
      "CONFLICT",
      409,
      "Você já convidou esta pessoa neste mês. Escolha outra."
    );
  }
  return "invited";
}

export async function cancelInvite(
  db: Database,
  userId: string,
  inviteId: string
): Promise<void> {
  await db
    .delete(goalPairs)
    .where(
      and(
        eq(goalPairs.id, inviteId),
        eq(goalPairs.inviterId, userId),
        isPending
      )
    );
}

export async function answerInvite(
  db: Database,
  userId: string,
  { inviteId, accept }: { inviteId: string; accept: boolean },
  now: Date = new Date()
): Promise<void> {
  const [invite] = await db
    .select()
    .from(goalPairs)
    .where(
      and(
        eq(goalPairs.id, inviteId),
        eq(goalPairs.inviteeId, userId),
        isPending
      )
    )
    .limit(1);
  if (!invite || !openGoalMonths(now).includes(invite.month)) {
    throw new GoalError("NOT_FOUND", 404, "Este convite não vale mais.");
  }
  if (!accept) {
    await db
      .update(goalPairs)
      .set({ endedAt: now, endedById: userId })
      .where(and(eq(goalPairs.id, inviteId), isPending));
    return;
  }

  const [, active, blocked] = await Promise.all([
    requireOpenGoal(
      db,
      userId,
      invite.month,
      "Crie a sua meta para aceitar o convite."
    ),
    findActiveMembers(db, [invite.inviterId]),
    isBlockedBetween(db, userId, invite.inviterId),
  ]);
  if (!active.has(invite.inviterId) || blocked) {
    throw new GoalError("NOT_FOUND", 404, "Este convite não vale mais.");
  }
  const people = [invite.inviterId, userId];
  const isTaken = db
    .select({ id: goalPairs.id })
    .from(goalPairs)
    .where(
      and(
        eq(goalPairs.month, invite.month),
        isActive,
        or(
          inArray(goalPairs.inviterId, people),
          inArray(goalPairs.inviteeId, people)
        )
      )
    );
  // Conferir e gravar no mesmo comando: dois convites aceitos ao mesmo tempo
  // nao deixam ninguem com duas duplas.
  const [accepted] = await db
    .update(goalPairs)
    .set({ acceptedAt: now })
    .where(
      and(eq(goalPairs.id, inviteId), isPending, notExists(isTaken))
    )
    .returning({ id: goalPairs.id });
  if (!accepted) {
    throw new GoalError(
      "CONFLICT",
      409,
      "Um de vocês já tem dupla neste mês."
    );
  }
  // Os outros convites dos dois perdem o sentido.
  await db.batch([
    db
      .delete(goalPairs)
      .where(
        and(
          eq(goalPairs.month, invite.month),
          inArray(goalPairs.inviterId, people),
          isPending
        )
      ),
    db
      .update(goalPairs)
      .set({ endedAt: now, endedById: goalPairs.inviteeId })
      .where(
        and(
          eq(goalPairs.month, invite.month),
          inArray(goalPairs.inviteeId, people),
          isPending
        )
      ),
  ]);
}

/** Sem pedir motivo. As duas metas continuam, cada uma com a sua. */
export async function leavePair(
  db: Database,
  userId: string,
  month: string,
  now: Date = new Date()
): Promise<void> {
  assertOpenMonth(month, now);
  await endActivePair(db, userId, month, now);
}

/** Bloquear alguem tambem termina a dupla e os convites entre os dois. */
export async function endPairsBetween(
  db: Database,
  userId: string,
  otherId: string,
  now: Date = new Date()
): Promise<void> {
  await db
    .update(goalPairs)
    .set({ endedAt: now, endedById: userId })
    .where(
      and(
        isNull(goalPairs.endedAt),
        gte(goalPairs.month, goalMonth(now)),
        involves(userId),
        involves(otherId)
      )
    );
}

interface PairRow {
  id: string;
  inviter_id: string;
  accepted_at: number | null;
  other_id: string;
  handle: string;
  display_name: string;
  avatar: string | null;
  is_away: number;
  goal_id: string | null;
  body: string | null;
  visibility: GoalVisibility | null;
  outcome: GoalOutcome | null;
  goal_created_at: number | null;
}

const memberOf = (row: {
  other_id: string;
  handle: string;
  display_name: string;
  avatar: string | null;
}): GoalMember => ({
  userId: row.other_id,
  handle: row.handle,
  displayName: row.display_name,
  avatarMediaId: row.avatar,
});

/** A meta da pessoa, a da dupla e os convites, num mes. */
export async function getGoalBoard(
  db: Database,
  userId: string,
  month: string
): Promise<GoalBoard> {
  const [mine, pairs] = await Promise.all([
    findGoal(db, userId, month),
    db.all<PairRow>(sql`
      SELECT r.id, r.inviter_id, r.accepted_at, r.other_id,
        p.handle, p.display_name, p.avatar_media_id AS avatar,
        NOT (${notSuspended("r.other_id")}) AS is_away,
        g.id AS goal_id, g.body, g.visibility, g.outcome, g.created_at AS goal_created_at
      FROM (
        SELECT id, inviter_id, accepted_at, created_at, invitee_id AS other_id
        FROM goal_pairs
        WHERE inviter_id = ${userId} AND month = ${month} AND ended_at IS NULL
        UNION ALL
        SELECT id, inviter_id, accepted_at, created_at, inviter_id
        FROM goal_pairs
        WHERE invitee_id = ${userId} AND month = ${month} AND ended_at IS NULL
      ) r
      JOIN profiles p ON p.user_id = r.other_id
      LEFT JOIN goals g ON g.user_id = r.other_id AND g.month = ${month}
      ORDER BY r.created_at, r.id
    `),
  ]);
  const present = pairs.filter((row) => Number(row.is_away) === 0);
  const paired = pairs.find((row) => row.accepted_at !== null);
  const partnerGoalId =
    paired && Number(paired.is_away) === 0 ? paired.goal_id : null;
  const goalIds = [mine?.id, partnerGoalId].filter((id) => id != null);
  const notes = goalIds.length
    ? await db
        .select()
        .from(goalCheckIns)
        .where(inArray(goalCheckIns.goalId, goalIds))
        .orderBy(desc(goalCheckIns.week))
    : [];
  const checkInsOf = (goalId: string) =>
    notes
      .filter((item) => item.goalId === goalId)
      .map(({ week, note }) => ({ week, note }));
  const sent = present.find(
    (row) => row.accepted_at === null && row.inviter_id === userId
  );

  return {
    mine: mine && {
      id: mine.id,
      body: mine.body,
      visibility: mine.visibility,
      outcome: mine.outcome,
      firstWeek: firstGoalWeek(month, mine.createdAt),
      checkIns: checkInsOf(mine.id),
    },
    partner: paired
      ? {
          member: memberOf(paired),
          goal: partnerGoalId
            ? {
                id: partnerGoalId,
                body: paired.body ?? "",
                visibility: paired.visibility ?? "pair",
                outcome: paired.outcome,
                firstWeek: firstGoalWeek(
                  month,
                  new Date(Number(paired.goal_created_at))
                ),
                checkIns: checkInsOf(partnerGoalId),
              }
            : null,
        }
      : null,
    invites: present
      .filter((row) => row.accepted_at === null && row.inviter_id !== userId)
      .map((row) => ({
        id: row.id,
        member: memberOf(row),
        body: row.body ?? "",
      })),
    sentInvite: sent ? { id: sent.id, member: memberOf(sent) } : null,
  };
}

const activePairOf = (column: string) => sql`
  SELECT 1 FROM goal_pairs a
  WHERE a.month = g.month AND a.accepted_at IS NOT NULL AND a.ended_at IS NULL
    AND ${sql.raw(column)} IN (a.inviter_id, a.invitee_id)
`;

/** Metas abertas ao clube, sem as que a pagina ja mostra: a sua, a da dupla e as dos convites. */
export async function listClubGoals(
  db: Database,
  userId: string,
  {
    month,
    freeFirst,
    limit,
    offset,
  }: { month: string; freeFirst: boolean; limit: number; offset: number }
): Promise<{ items: ClubGoal[]; hasMore: boolean }> {
  const rows = await db.all<{
    id: string;
    body: string;
    outcome: GoalOutcome | null;
    created_at: number;
    other_id: string;
    handle: string;
    display_name: string;
    avatar: string | null;
    weeks: string | null;
    is_free: number;
  }>(sql`
    SELECT g.id, g.body, g.outcome, g.created_at,
      p.user_id AS other_id, p.handle, p.display_name, p.avatar_media_id AS avatar,
      (SELECT group_concat(c.week) FROM goal_check_ins c WHERE c.goal_id = g.id) AS weeks,
      (
        g.outcome IS NULL
        AND NOT EXISTS (${activePairOf("g.user_id")})
        AND NOT EXISTS (
          SELECT 1 FROM goal_pairs i
          WHERE i.inviter_id = ${userId} AND i.month = g.month AND i.invitee_id = g.user_id
        )
        AND NOT EXISTS (
          SELECT 1 FROM member_blocks b
          WHERE (b.blocker_id = ${userId} AND b.blocked_id = g.user_id)
            OR (b.blocker_id = g.user_id AND b.blocked_id = ${userId})
        )
      ) AS is_free
    FROM goals g
    JOIN profiles p ON p.user_id = g.user_id
    WHERE g.month = ${month} AND g.visibility = 'club' AND g.user_id <> ${userId}
      AND ${notSuspended("g.user_id")}
      AND NOT EXISTS (
        ${activePairOf("g.user_id")} AND ${userId} IN (a.inviter_id, a.invitee_id)
      )
      AND NOT EXISTS (
        SELECT 1 FROM goal_pairs w
        WHERE w.invitee_id = ${userId} AND w.month = g.month
          AND w.inviter_id = g.user_id AND w.ended_at IS NULL
      )
    ORDER BY ${freeFirst ? sql`is_free DESC,` : sql``} g.created_at DESC, g.id DESC
    LIMIT ${limit + 1} OFFSET ${offset}
  `);
  return {
    items: rows.slice(0, limit).map((row) => ({
      id: row.id,
      member: memberOf(row),
      body: row.body,
      outcome: row.outcome,
      firstWeek: firstGoalWeek(month, new Date(Number(row.created_at))),
      weeks: (row.weeks ?? "").split(",").filter(Boolean).map(Number),
      isFree: Number(row.is_free) === 1,
    })),
    hasMore: rows.length > limit,
  };
}

/** Os meses que ja passaram, do mais novo para o mais antigo. */
export async function listPastGoals(
  db: Database,
  userId: string,
  now: Date = new Date()
): Promise<PastGoal[]> {
  return db
    .select({
      id: goals.id,
      month: goals.month,
      body: goals.body,
      outcome: goals.outcome,
      partnerName: sql<string | null>`(
        SELECT p.display_name FROM goal_pairs a
        JOIN profiles p ON p.user_id = CASE a.inviter_id WHEN ${userId} THEN a.invitee_id ELSE a.inviter_id END
        -- Com o nome da tabela: sem ele, "month" seria o da propria dupla.
        WHERE a.month = goals.month AND ${userId} IN (a.inviter_id, a.invitee_id)
          AND a.accepted_at IS NOT NULL AND a.ended_at IS NULL
        LIMIT 1
      )`,
    })
    .from(goals)
    .where(and(eq(goals.userId, userId), lt(goals.month, goalMonth(now))))
    .orderBy(desc(goals.month))
    .limit(PAST_GOALS_MAX);
}

/** O mes que a pagina abre: o atual, ate a meta dele terminar. */
export async function pickGoalMonth(
  db: Database,
  userId: string,
  now: Date = new Date()
): Promise<string> {
  const [current, next] = openGoalMonths(now);
  if (!next) {
    return current!;
  }
  const goal = await findGoal(db, userId, current!);
  return goal && !goal.outcome ? current! : next;
}

/** O texto que a denuncia copia. Nulo quando a pessoa nao pode ver a meta. */
export async function readGoalForReport(
  db: Database,
  reporterId: string,
  goalId: string
): Promise<{ authorId: string; text: string } | null> {
  const [goal] = await db
    .select()
    .from(goals)
    .where(and(eq(goals.id, goalId), ne(goals.userId, reporterId)))
    .limit(1);
  if (!goal) {
    return null;
  }
  const [pair] = await db
    .select({ acceptedAt: goalPairs.acceptedAt })
    .from(goalPairs)
    .where(
      and(
        eq(goalPairs.month, goal.month),
        involves(goal.userId),
        involves(reporterId),
        // Quem saiu da dupla ainda pode contar o que aconteceu.
        or(isNotNull(goalPairs.acceptedAt), isPending)
      )
    )
    .orderBy(desc(goalPairs.acceptedAt))
    .limit(1);
  if (!pair) {
    return goal.visibility === "club"
      ? { authorId: goal.userId, text: goal.body }
      : null;
  }
  const notes = pair.acceptedAt
    ? await db
        .select({ note: goalCheckIns.note })
        .from(goalCheckIns)
        .where(eq(goalCheckIns.goalId, goalId))
        .orderBy(goalCheckIns.week)
    : [];
  return {
    authorId: goal.userId,
    text: [goal.body, ...notes.map((item) => item.note)].join("\n"),
  };
}
