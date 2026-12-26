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
import {
  PRIVATE_REPORT_TYPES,
  REPORT_REASON_CATEGORIES,
  REPORT_STATUSES,
} from "../constants";
import { users } from "./auth";

/** Sempre duas pessoas, com o menor id em `first`: assim a dupla e unica. */
export const conversations = sqliteTable(
  "conversations",
  {
    id: text("id").primaryKey(),
    firstUserId: text("first_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    secondUserId: text("second_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    firstSeenAt: integer("first_seen_at", { mode: "timestamp_ms" }),
    secondSeenAt: integer("second_seen_at", { mode: "timestamp_ms" }),
    // Sobe a cada mudanca: quem esta com a conversa aberta so le de novo se subiu.
    revision: integer("revision").notNull().default(0),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    check(
      "chk_conversations_order",
      sql`${table.firstUserId} < ${table.secondUserId}`
    ),
    uniqueIndex("uq_conversations_pair").on(
      table.firstUserId,
      table.secondUserId
    ),
    index("idx_conversations_second").on(table.secondUserId),
  ]
);

export const directMessages = sqliteTable(
  "direct_messages",
  {
    id: text("id").primaryKey(),
    conversationId: text("conversation_id")
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    authorId: text("author_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    index("idx_direct_messages_conversation").on(
      table.conversationId,
      desc(table.createdAt),
      desc(table.id)
    ),
    index("idx_direct_messages_author").on(table.authorId),
  ]
);

export const memberBlocks = sqliteTable(
  "member_blocks",
  {
    blockerId: text("blocker_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    blockedId: text("blocked_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.blockerId, table.blockedId] }),
    index("idx_member_blocks_blocked").on(table.blockedId),
  ]
);

/**
 * Denuncia de texto que o Admin nao tem onde ver: mensagem direta e meta.
 * Guarda uma copia porque quem escreveu pode apagar.
 */
export const messageReports = sqliteTable(
  "message_reports",
  {
    id: text("id").primaryKey(),
    reporterUserId: text("reporter_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    // Quem escreveu. Ao excluir a conta, a copia do texto sai junto.
    authorUserId: text("author_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    targetType: text("target_type", { enum: PRIVATE_REPORT_TYPES })
      .notNull()
      .default("message"),
    // Id da mensagem ou da meta, conforme `targetType`.
    messageId: text("message_id").notNull(),
    body: text("body").notNull(),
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
    index("idx_message_reports_status").on(table.status, desc(table.createdAt)),
    index("idx_message_reports_reporter").on(table.reporterUserId),
    index("idx_message_reports_author").on(table.authorUserId),
  ]
);
