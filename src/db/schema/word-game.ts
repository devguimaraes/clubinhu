import { sql } from "drizzle-orm";
import {
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";
import { users } from "./auth";
import { posts } from "./community";

/** Uma palavra por dia, a mesma para todo mundo. Vale a ultima que ja comecou. */
export const wordRounds = sqliteTable(
  "word_rounds",
  {
    id: text("id").primaryKey(),
    // Com acento e em maiusculas, como aparece no final.
    word: text("word").notNull(),
    // A coluna nasceu como explicacao, mostrada so no fim.
    hint: text("explanation").notNull(),
    startsAt: integer("starts_at", { mode: "timestamp_ms" }).notNull(),
    // Conversa sobre a palavra, para quem e do clube.
    postId: text("post_id").references(() => posts.id, {
      onDelete: "set null",
    }),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [uniqueIndex("uq_word_rounds_starts_at").on(table.startsAt)]
);

/** So de Members. Quem joga sem conta guarda as tentativas num cookie. */
export const wordPlays = sqliteTable(
  "word_plays",
  {
    roundId: text("round_id")
      .notNull()
      .references(() => wordRounds.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    guesses: text("guesses", { mode: "json" })
      .$type<string[]>()
      .notNull()
      .default(sql`'[]'`),
    finishedAt: integer("finished_at", { mode: "timestamp_ms" }),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.roundId, table.userId] }),
    index("idx_word_plays_user").on(table.userId),
  ]
);
