import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";
import { PROFILE_NICHES, type Segment } from "../constants";
import { users } from "./auth";
import { mediaAssets } from "./community";

export const invitations = sqliteTable(
  "invitations",
  {
    id: text("id").primaryKey(),
    code: text("code").notNull().unique(),
    createdByAdminId: text("created_by_admin_id").references(() => users.id, {
      onDelete: "set null",
    }),
    note: text("note"),
    maxUses: integer("max_uses").notNull().default(1),
    usesCount: integer("uses_count").notNull().default(0),
    expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
    revokedAt: integer("revoked_at", { mode: "timestamp_ms" }),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    check("chk_invitations_max_uses_min", sql`${table.maxUses} >= 1`),
    check("chk_invitations_uses_count_min", sql`${table.usesCount} >= 0`),
    check(
      "chk_invitations_uses_within_max",
      sql`${table.usesCount} <= ${table.maxUses}`
    ),
    index("idx_invitations_active").on(table.revokedAt, table.expiresAt),
  ]
);

export const waitlistEntries = sqliteTable(
  "waitlist_entries",
  {
    // UUID aleatorio: tambem serve de chave no link para sair da lista.
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    email: text("email").notNull().unique(),
    consentedAt: integer("consented_at", { mode: "timestamp_ms" }).notNull(),
    invitationId: text("invitation_id").references(() => invitations.id, {
      onDelete: "set null",
    }),
    invitedAt: integer("invited_at", { mode: "timestamp_ms" }),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    index("idx_waitlist_entries_queue").on(table.invitedAt, table.createdAt),
  ]
);

export const profiles = sqliteTable(
  "profiles",
  {
    userId: text("user_id")
      .primaryKey()
      .references(() => users.id, { onDelete: "cascade" }),
    handle: text("handle").notNull().unique(),
    displayName: text("display_name").notNull(),
    bio: text("bio"),
    niche: text("niche", { enum: PROFILE_NICHES }).notNull(),
    // Lista curta em JSON: sai junto com o Profile na exportacao e na exclusao.
    segments: text("segments", { mode: "json" })
      .$type<Segment[]>()
      .notNull()
      .default([]),
    avatarMediaId: text("avatar_media_id").references(() => mediaAssets.id, {
      onDelete: "set null",
    }),
    instagramUrl: text("instagram_url"),
    tiktokUrl: text("tiktok_url"),
    youtubeUrl: text("youtube_url"),
    linkedinUrl: text("linkedin_url"),
    websiteUrl: text("website_url"),
    // Ultima vez que o Member abriu os avisos.
    noticesSeenAt: integer("notices_seen_at", { mode: "timestamp_ms" }),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    check("chk_profiles_handle_lowercase", sql`lower(${table.handle}) = ${table.handle}`),
    check(
      "chk_profiles_niche",
      sql`${table.niche} IN ('social_media', 'creator', 'agencia', 'estrategista', 'audiovisual', 'outro')`
    ),
    index("idx_profiles_niche").on(table.niche),
    index("idx_profiles_display_name").on(table.displayName),
    index("idx_profiles_created").on(table.createdAt),
  ]
);

export const suspensions = sqliteTable(
  "suspensions",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    suspendedByAdminId: text("suspended_by_admin_id").references(
      () => users.id,
      { onDelete: "set null" }
    ),
    reason: text("reason").notNull(),
    active: integer("active", { mode: "boolean" }).notNull().default(true),
    revokedAt: integer("revoked_at", { mode: "timestamp_ms" }),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    index("idx_suspensions_user_active").on(table.userId, table.active),
    uniqueIndex("uq_suspensions_one_active_per_user")
      .on(table.userId)
      .where(sql`${table.active} = 1`),
  ]
);
