import { desc, sql } from "drizzle-orm";
import { check, index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import {
  REPORT_REASON_CATEGORIES,
  REPORT_STATUSES,
  REPORT_TARGET_TYPES,
} from "../constants";
import { users } from "./auth";

export const reports = sqliteTable(
  "reports",
  {
    id: text("id").primaryKey(),
    reporterUserId: text("reporter_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    targetType: text("target_type", { enum: REPORT_TARGET_TYPES }).notNull(),
    targetId: text("target_id").notNull(),
    reasonCategory: text("reason_category", {
      enum: REPORT_REASON_CATEGORIES,
    }).notNull(),
    details: text("details"),
    status: text("status", { enum: REPORT_STATUSES })
      .notNull()
      .default("open"),
    resolvedByAdminId: text("resolved_by_admin_id").references(() => users.id, {
      onDelete: "set null",
    }),
    resolvedAt: integer("resolved_at", { mode: "timestamp_ms" }),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    check(
      "chk_reports_target_type",
      sql`${table.targetType} IN ('post', 'comment')`
    ),
    check(
      "chk_reports_reason_category",
      sql`${table.reasonCategory} IN ('spam', 'harassment', 'inappropriate', 'image_rights', 'other')`
    ),
    check(
      "chk_reports_status",
      sql`${table.status} IN ('open', 'resolved_removed', 'resolved_dismissed')`
    ),
    index("idx_reports_status_created").on(table.status, desc(table.createdAt)),
    index("idx_reports_target").on(table.targetType, table.targetId),
  ]
);
