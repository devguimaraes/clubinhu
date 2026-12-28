import { desc, sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";
import { GOAL_OUTCOMES, GOAL_VISIBILITIES } from "../constants";
import { users } from "./auth";

/** Uma meta por pessoa em cada mes. `month` e "2027-01", no fuso do clube. */
export const goals = sqliteTable(
  "goals",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    month: text("month").notNull(),
    body: text("body").notNull(),
    visibility: text("visibility", { enum: GOAL_VISIBILITIES }).notNull(),
    // Nulo enquanto a pessoa nao disse como terminou.
    outcome: text("outcome", { enum: GOAL_OUTCOMES }),
    closedAt: integer("closed_at", { mode: "timestamp_ms" }),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    uniqueIndex("uq_goals_user_month").on(table.userId, table.month),
    index("idx_goals_club").on(
      table.month,
      table.visibility,
      desc(table.createdAt)
    ),
  ]
);

/** Um registro por semana do mes, de 1 a 4. So a dupla le. */
export const goalCheckIns = sqliteTable(
  "goal_check_ins",
  {
    goalId: text("goal_id")
      .notNull()
      .references(() => goals.id, { onDelete: "cascade" }),
    week: integer("week").notNull(),
    note: text("note").notNull(),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.goalId, table.week] })]
);

/**
 * O convite e a dupla na mesma linha: pendente, aceito (`acceptedAt`) ou
 * terminado (`endedAt`). Quem ja foi chamado nao e chamado de novo no mes.
 */
export const goalPairs = sqliteTable(
  "goal_pairs",
  {
    id: text("id").primaryKey(),
    month: text("month").notNull(),
    inviterId: text("inviter_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    inviteeId: text("invitee_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    acceptedAt: integer("accepted_at", { mode: "timestamp_ms" }),
    endedAt: integer("ended_at", { mode: "timestamp_ms" }),
    endedById: text("ended_by_id").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    check(
      "chk_goal_pairs_two_people",
      sql`${table.inviterId} <> ${table.inviteeId}`
    ),
    uniqueIndex("uq_goal_pairs_inviter").on(
      table.inviterId,
      table.month,
      table.inviteeId
    ),
    index("idx_goal_pairs_invitee").on(table.inviteeId, table.month),
    index("idx_goal_pairs_ended_by").on(table.endedById),
  ]
);
