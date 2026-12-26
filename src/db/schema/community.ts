import { asc, desc, sql } from "drizzle-orm";
import {
  type AnySQLiteColumn,
  check,
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";
import {
  ALLOWED_IMAGE_MIME_TYPES,
  LIKE_TARGET_TYPES,
  MEDIA_PURPOSES,
  MEDIA_SOURCES,
  MEDIA_STATUSES,
  SEGMENTS,
} from "../constants";
import { users } from "./auth";

export const topics = sqliteTable(
  "topics",
  {
    id: text("id").primaryKey(),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
    description: text("description"),
    sortOrder: integer("sort_order").notNull().default(0),
    archivedAt: integer("archived_at", { mode: "timestamp_ms" }),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [index("idx_topics_order").on(table.archivedAt, table.sortOrder)]
);

export const posts = sqliteTable(
  "posts",
  {
    id: text("id").primaryKey(),
    authorId: text("author_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    topicId: text("topic_id")
      .notNull()
      .references(() => topics.id, { onDelete: "restrict" }),
    body: text("body").notNull().default(""),
    segment: text("segment", { enum: SEGMENTS }),
    // Opt-in do autor: sem isso, o texto nunca sai do Club.
    allowExternalShare: integer("allow_external_share", { mode: "boolean" })
      .notNull()
      .default(false),
    pinnedAt: integer("pinned_at", { mode: "timestamp_ms" }),
    editedAt: integer("edited_at", { mode: "timestamp_ms" }),
    deletedAt: integer("deleted_at", { mode: "timestamp_ms" }),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    index("idx_posts_feed").on(
      table.deletedAt,
      desc(table.pinnedAt),
      desc(table.createdAt),
      desc(table.id)
    ),
    index("idx_posts_topic_feed").on(
      table.topicId,
      table.deletedAt,
      desc(table.pinnedAt),
      desc(table.createdAt),
      desc(table.id)
    ),
    index("idx_posts_segment_feed").on(
      table.segment,
      table.deletedAt,
      desc(table.pinnedAt),
      desc(table.createdAt),
      desc(table.id)
    ),
    index("idx_posts_author").on(
      table.authorId,
      table.deletedAt,
      desc(table.createdAt)
    ),
  ]
);

// Um Project e um Post com nome, link e situacao: o resto (texto, imagens,
// comentarios, denuncia, curtida que vira voto) continua no proprio Post.
export const projects = sqliteTable(
  "projects",
  {
    postId: text("post_id")
      .primaryKey()
      .references(() => posts.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    url: text("url"),
    inProgress: integer("in_progress", { mode: "boolean" })
      .notNull()
      .default(false),
    // Igual ao do Post, para o indice entregar a Vitrine ja em ordem.
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    index("idx_projects_created").on(desc(table.createdAt), desc(table.postId)),
  ]
);

export const comments = sqliteTable(
  "comments",
  {
    id: text("id").primaryKey(),
    postId: text("post_id")
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    // Nullable para tombstone LGPD quando ha respostas de outros membros
    authorId: text("author_id").references(() => users.id, {
      onDelete: "set null",
    }),
    parentCommentId: text("parent_comment_id").references(
      (): AnySQLiteColumn => comments.id,
      { onDelete: "set null" }
    ),
    rootCommentId: text("root_comment_id").references(
      (): AnySQLiteColumn => comments.id,
      { onDelete: "set null" }
    ),
    depth: integer("depth").notNull().default(0),
    body: text("body").notNull().default(""),
    editedAt: integer("edited_at", { mode: "timestamp_ms" }),
    deletedAt: integer("deleted_at", { mode: "timestamp_ms" }),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    check("chk_comments_depth_non_negative", sql`${table.depth} >= 0`),
    index("idx_comments_post_parent_created").on(
      table.postId,
      table.parentCommentId,
      asc(table.createdAt),
      asc(table.id)
    ),
    index("idx_comments_post_root_created").on(
      table.postId,
      table.rootCommentId,
      asc(table.createdAt),
      asc(table.id)
    ),
    index("idx_comments_author").on(table.authorId, table.deletedAt),
  ]
);

export const likes = sqliteTable(
  "likes",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    targetType: text("target_type", { enum: LIKE_TARGET_TYPES }).notNull(),
    targetId: text("target_id").notNull(),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    check(
      "chk_likes_target_type",
      sql`${table.targetType} IN ('post', 'comment')`
    ),
    uniqueIndex("uq_likes_user_target").on(
      table.userId,
      table.targetType,
      table.targetId
    ),
    index("idx_likes_target").on(table.targetType, table.targetId),
  ]
);

// O @ fica como foi escrito: se a pessoa troca de @, o link antigo segue nela.
export const mentions = sqliteTable(
  "mentions",
  {
    // `alvo:pessoa`, para nunca repetir a mesma mencao.
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    postId: text("post_id")
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    // Nulo quando a mencao esta no proprio Post.
    commentId: text("comment_id").references(() => comments.id, {
      onDelete: "cascade",
    }),
    handle: text("handle").notNull(),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    index("idx_mentions_user_created").on(table.userId, desc(table.createdAt)),
    index("idx_mentions_post").on(table.postId, table.commentId),
    index("idx_mentions_comment").on(table.commentId),
  ]
);

export const savedPosts = sqliteTable(
  "saved_posts",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    postId: text("post_id")
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.postId] }),
    index("idx_saved_posts_user_created").on(
      table.userId,
      desc(table.createdAt)
    ),
  ]
);

export const postLinkPreviews = sqliteTable("post_link_previews", {
  id: text("id").primaryKey(),
  postId: text("post_id")
    .notNull()
    .unique()
    .references(() => posts.id, { onDelete: "cascade" }),
  url: text("url").notNull(),
  title: text("title"),
  description: text("description"),
  imageUrl: text("image_url"),
  siteName: text("site_name"),
  fetchedAt: integer("fetched_at", { mode: "timestamp_ms" }).notNull(),
});

// Outbox Pattern: sem FK / ON DELETE CASCADE para users, posts ou comments.
// Exclusoes desvinculam o registro e marcam status = 'pending_delete' para limpeza no R2.
export const mediaAssets = sqliteTable(
  "media_assets",
  {
    id: text("id").primaryKey(),
    ownerUserId: text("owner_user_id"),
    purpose: text("purpose", { enum: MEDIA_PURPOSES }).notNull(),
    source: text("source", { enum: MEDIA_SOURCES }).notNull(),
    postId: text("post_id"),
    commentId: text("comment_id"),
    storageKey: text("storage_key").unique(),
    externalUrl: text("external_url"),
    mimeType: text("mime_type", { enum: ALLOWED_IMAGE_MIME_TYPES }).notNull(),
    sizeBytes: integer("size_bytes").notNull().default(0),
    width: integer("width"),
    height: integer("height"),
    sortOrder: integer("sort_order").notNull().default(0),
    status: text("status", { enum: MEDIA_STATUSES })
      .notNull()
      .default("pending"),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    check(
      "chk_media_purpose",
      sql`${table.purpose} IN ('avatar', 'post', 'comment')`
    ),
    check("chk_media_source", sql`${table.source} IN ('r2', 'giphy')`),
    check(
      "chk_media_status",
      sql`${table.status} IN ('pending', 'attached', 'pending_delete')`
    ),
    check(
      "chk_media_mime_type",
      sql`${table.mimeType} IN ('image/jpeg', 'image/png', 'image/webp', 'image/gif')`
    ),
    check(
      "chk_media_source_location",
      sql`(${table.source} = 'r2' AND ${table.storageKey} IS NOT NULL AND ${table.externalUrl} IS NULL) OR (${table.source} = 'giphy' AND ${table.externalUrl} IS NOT NULL AND ${table.storageKey} IS NULL)`
    ),
    check("chk_media_size_non_negative", sql`${table.sizeBytes} >= 0`),
    check("chk_media_sort_order_non_negative", sql`${table.sortOrder} >= 0`),
    index("idx_media_post").on(table.postId, table.sortOrder),
    index("idx_media_comment").on(table.commentId, table.sortOrder),
    index("idx_media_owner_status").on(table.ownerUserId, table.status),
    index("idx_media_outbox").on(table.status, table.source, table.createdAt),
  ]
);
