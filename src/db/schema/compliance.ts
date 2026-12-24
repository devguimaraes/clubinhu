import { desc } from "drizzle-orm";
import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

// Append-only (LGPD / Marco Civil): sem FK cascata para users,
// preservando registros por 6 meses mesmo apos exclusao da conta.
export const accessLogs = sqliteTable(
  "access_logs",
  {
    id: text("id").primaryKey(),
    userId: text("user_id"),
    actorHash: text("actor_hash").notNull(),
    action: text("action").notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    metadata: text("metadata"),
    occurredAt: integer("occurred_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    index("idx_access_logs_occurred_at").on(table.occurredAt),
    index("idx_access_logs_user_occurred").on(
      table.userId,
      desc(table.occurredAt)
    ),
  ]
);

// Buckets de rate limiting distribuido entre isolates do Cloudflare Worker.
export const rateLimits = sqliteTable(
  "rate_limits",
  {
    key: text("key").primaryKey(),
    count: integer("count").notNull(),
    resetAt: integer("reset_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [index("idx_rate_limits_reset_at").on(table.resetAt)]
);
