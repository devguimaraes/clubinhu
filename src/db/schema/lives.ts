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
import { LIVE_STATUSES } from "../constants";
import { users } from "./auth";
import { mediaAssets } from "./community";

export const liveSessions = sqliteTable(
  "live_sessions",
  {
    id: text("id").primaryKey(),
    title: text("title").notNull(),
    guestName: text("guest_name").notNull(),
    guestRole: text("guest_role"),
    // Enviada pelo Admin com a mesma regra de tamanho do avatar.
    guestPhotoMediaId: text("guest_photo_media_id").references(
      () => mediaAssets.id,
      { onDelete: "set null" }
    ),
    startsAt: integer("starts_at", { mode: "timestamp_ms" }).notNull(),
    status: text("status", { enum: LIVE_STATUSES })
      .notNull()
      .default("scheduled"),
    // Transmissao e gravacao usam o mesmo video do YouTube.
    youtubeId: text("youtube_id"),
    // So contadores: ninguem fica registrado por reagir.
    laughCount: integer("laugh_count").notNull().default(0),
    heartCount: integer("heart_count").notNull().default(0),
    createdByAdminId: text("created_by_admin_id").references(() => users.id, {
      onDelete: "set null",
    }),
    openedAt: integer("opened_at", { mode: "timestamp_ms" }),
    endedAt: integer("ended_at", { mode: "timestamp_ms" }),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    check(
      "chk_live_sessions_status",
      sql`${table.status} IN ('scheduled', 'live', 'ended')`
    ),
    index("idx_live_sessions_status_start").on(table.status, table.startsAt),
    // Uma live por vez.
    uniqueIndex("uq_live_sessions_one_live")
      .on(table.status)
      .where(sql`${table.status} = 'live'`),
  ]
);

export const liveReminders = sqliteTable(
  "live_reminders",
  {
    liveSessionId: text("live_session_id")
      .notNull()
      .references(() => liveSessions.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.liveSessionId, table.userId] }),
    index("idx_live_reminders_user").on(table.userId),
  ]
);

export const liveChatMessages = sqliteTable(
  "live_chat_messages",
  {
    id: text("id").primaryKey(),
    liveSessionId: text("live_session_id")
      .notNull()
      .references(() => liveSessions.id, { onDelete: "cascade" }),
    authorId: text("author_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    index("idx_live_chat_session_created").on(
      table.liveSessionId,
      desc(table.createdAt),
      desc(table.id)
    ),
    index("idx_live_chat_author").on(table.authorId),
  ]
);
