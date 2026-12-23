CREATE TABLE `access_logs` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text,
	`actor_hash` text NOT NULL,
	`action` text NOT NULL,
	`ip_address` text,
	`user_agent` text,
	`metadata` text,
	`occurred_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_access_logs_occurred_at` ON `access_logs` (`occurred_at`);--> statement-breakpoint
CREATE INDEX `idx_access_logs_user_occurred` ON `access_logs` (`user_id`,"occurred_at" desc);--> statement-breakpoint
CREATE TABLE `accounts` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`account_id` text NOT NULL,
	`provider_id` text NOT NULL,
	`access_token` text,
	`refresh_token` text,
	`id_token` text,
	`access_token_expires_at` integer,
	`refresh_token_expires_at` integer,
	`scope` text,
	`password` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_accounts_provider_account` ON `accounts` (`provider_id`,`account_id`);--> statement-breakpoint
CREATE INDEX `idx_accounts_user_id` ON `accounts` (`user_id`);--> statement-breakpoint
CREATE TABLE `comments` (
	`id` text PRIMARY KEY NOT NULL,
	`post_id` text NOT NULL,
	`author_id` text,
	`parent_comment_id` text,
	`root_comment_id` text,
	`depth` integer DEFAULT 0 NOT NULL,
	`body` text DEFAULT '' NOT NULL,
	`edited_at` integer,
	`deleted_at` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`post_id`) REFERENCES `posts`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`author_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`parent_comment_id`) REFERENCES `comments`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`root_comment_id`) REFERENCES `comments`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "chk_comments_depth_non_negative" CHECK("comments"."depth" >= 0)
);
--> statement-breakpoint
CREATE INDEX `idx_comments_post_parent_created` ON `comments` (`post_id`,`parent_comment_id`,"created_at" asc,"id" asc);--> statement-breakpoint
CREATE INDEX `idx_comments_post_root_created` ON `comments` (`post_id`,`root_comment_id`,"created_at" asc,"id" asc);--> statement-breakpoint
CREATE INDEX `idx_comments_author` ON `comments` (`author_id`,`deleted_at`);--> statement-breakpoint
CREATE TABLE `invitations` (
	`id` text PRIMARY KEY NOT NULL,
	`code` text NOT NULL,
	`created_by_admin_id` text,
	`note` text,
	`max_uses` integer DEFAULT 1 NOT NULL,
	`uses_count` integer DEFAULT 0 NOT NULL,
	`expires_at` integer NOT NULL,
	`revoked_at` integer,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`created_by_admin_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "chk_invitations_max_uses_min" CHECK("invitations"."max_uses" >= 1),
	CONSTRAINT "chk_invitations_uses_count_min" CHECK("invitations"."uses_count" >= 0),
	CONSTRAINT "chk_invitations_uses_within_max" CHECK("invitations"."uses_count" <= "invitations"."max_uses")
);
--> statement-breakpoint
CREATE UNIQUE INDEX `invitations_code_unique` ON `invitations` (`code`);--> statement-breakpoint
CREATE INDEX `idx_invitations_active` ON `invitations` (`revoked_at`,`expires_at`);--> statement-breakpoint
CREATE TABLE `likes` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`target_type` text NOT NULL,
	`target_id` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "chk_likes_target_type" CHECK("likes"."target_type" IN ('post', 'comment'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_likes_user_target` ON `likes` (`user_id`,`target_type`,`target_id`);--> statement-breakpoint
CREATE INDEX `idx_likes_target` ON `likes` (`target_type`,`target_id`);--> statement-breakpoint
CREATE TABLE `media_assets` (
	`id` text PRIMARY KEY NOT NULL,
	`owner_user_id` text,
	`purpose` text NOT NULL,
	`source` text NOT NULL,
	`post_id` text,
	`comment_id` text,
	`storage_key` text,
	`external_url` text,
	`mime_type` text NOT NULL,
	`size_bytes` integer DEFAULT 0 NOT NULL,
	`width` integer,
	`height` integer,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`created_at` integer NOT NULL,
	CONSTRAINT "chk_media_purpose" CHECK("media_assets"."purpose" IN ('avatar', 'post', 'comment')),
	CONSTRAINT "chk_media_source" CHECK("media_assets"."source" IN ('r2', 'giphy')),
	CONSTRAINT "chk_media_status" CHECK("media_assets"."status" IN ('pending', 'attached', 'pending_delete')),
	CONSTRAINT "chk_media_mime_type" CHECK("media_assets"."mime_type" IN ('image/jpeg', 'image/png', 'image/webp', 'image/gif')),
	CONSTRAINT "chk_media_source_location" CHECK(("media_assets"."source" = 'r2' AND "media_assets"."storage_key" IS NOT NULL AND "media_assets"."external_url" IS NULL) OR ("media_assets"."source" = 'giphy' AND "media_assets"."external_url" IS NOT NULL AND "media_assets"."storage_key" IS NULL)),
	CONSTRAINT "chk_media_size_non_negative" CHECK("media_assets"."size_bytes" >= 0),
	CONSTRAINT "chk_media_sort_order_non_negative" CHECK("media_assets"."sort_order" >= 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `media_assets_storage_key_unique` ON `media_assets` (`storage_key`);--> statement-breakpoint
CREATE INDEX `idx_media_post` ON `media_assets` (`post_id`,`sort_order`);--> statement-breakpoint
CREATE INDEX `idx_media_comment` ON `media_assets` (`comment_id`,`sort_order`);--> statement-breakpoint
CREATE INDEX `idx_media_owner_status` ON `media_assets` (`owner_user_id`,`status`);--> statement-breakpoint
CREATE INDEX `idx_media_outbox` ON `media_assets` (`status`,`source`,`created_at`);--> statement-breakpoint
CREATE TABLE `post_link_previews` (
	`id` text PRIMARY KEY NOT NULL,
	`post_id` text NOT NULL,
	`url` text NOT NULL,
	`title` text,
	`description` text,
	`image_url` text,
	`site_name` text,
	`fetched_at` integer NOT NULL,
	FOREIGN KEY (`post_id`) REFERENCES `posts`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `post_link_previews_post_id_unique` ON `post_link_previews` (`post_id`);--> statement-breakpoint
CREATE TABLE `posts` (
	`id` text PRIMARY KEY NOT NULL,
	`author_id` text NOT NULL,
	`topic_id` text NOT NULL,
	`body` text DEFAULT '' NOT NULL,
	`pinned_at` integer,
	`edited_at` integer,
	`deleted_at` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`author_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`topic_id`) REFERENCES `topics`(`id`) ON UPDATE no action ON DELETE restrict
);
--> statement-breakpoint
CREATE INDEX `idx_posts_feed` ON `posts` (`deleted_at`,"pinned_at" desc,"created_at" desc,"id" desc);--> statement-breakpoint
CREATE INDEX `idx_posts_topic_feed` ON `posts` (`topic_id`,`deleted_at`,"pinned_at" desc,"created_at" desc,"id" desc);--> statement-breakpoint
CREATE INDEX `idx_posts_author` ON `posts` (`author_id`,`deleted_at`,"created_at" desc);--> statement-breakpoint
CREATE TABLE `profiles` (
	`user_id` text PRIMARY KEY NOT NULL,
	`handle` text NOT NULL,
	`display_name` text NOT NULL,
	`bio` text,
	`niche` text NOT NULL,
	`avatar_media_id` text,
	`instagram_url` text,
	`tiktok_url` text,
	`youtube_url` text,
	`linkedin_url` text,
	`website_url` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`avatar_media_id`) REFERENCES `media_assets`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "chk_profiles_handle_lowercase" CHECK(lower("profiles"."handle") = "profiles"."handle"),
	CONSTRAINT "chk_profiles_niche" CHECK("profiles"."niche" IN ('social_media', 'creator', 'agencia', 'estrategista', 'audiovisual', 'outro'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `profiles_handle_unique` ON `profiles` (`handle`);--> statement-breakpoint
CREATE INDEX `idx_profiles_niche` ON `profiles` (`niche`);--> statement-breakpoint
CREATE INDEX `idx_profiles_display_name` ON `profiles` (`display_name`);--> statement-breakpoint
CREATE TABLE `reports` (
	`id` text PRIMARY KEY NOT NULL,
	`reporter_user_id` text,
	`target_type` text NOT NULL,
	`target_id` text NOT NULL,
	`reason_category` text NOT NULL,
	`details` text,
	`status` text DEFAULT 'open' NOT NULL,
	`resolved_by_admin_id` text,
	`resolved_at` integer,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`reporter_user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`resolved_by_admin_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "chk_reports_target_type" CHECK("reports"."target_type" IN ('post', 'comment')),
	CONSTRAINT "chk_reports_reason_category" CHECK("reports"."reason_category" IN ('spam', 'harassment', 'inappropriate', 'image_rights', 'other')),
	CONSTRAINT "chk_reports_status" CHECK("reports"."status" IN ('open', 'resolved_removed', 'resolved_dismissed'))
);
--> statement-breakpoint
CREATE INDEX `idx_reports_status_created` ON `reports` (`status`,"created_at" desc);--> statement-breakpoint
CREATE INDEX `idx_reports_target` ON `reports` (`target_type`,`target_id`);--> statement-breakpoint
CREATE TABLE `sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`token` text NOT NULL,
	`expires_at` integer NOT NULL,
	`ip_address` text,
	`user_agent` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `sessions_token_unique` ON `sessions` (`token`);--> statement-breakpoint
CREATE INDEX `idx_sessions_user_id` ON `sessions` (`user_id`);--> statement-breakpoint
CREATE TABLE `suspensions` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`suspended_by_admin_id` text,
	`reason` text NOT NULL,
	`active` integer DEFAULT true NOT NULL,
	`revoked_at` integer,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`suspended_by_admin_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `idx_suspensions_user_active` ON `suspensions` (`user_id`,`active`);--> statement-breakpoint
CREATE UNIQUE INDEX `uq_suspensions_one_active_per_user` ON `suspensions` (`user_id`) WHERE "suspensions"."active" = 1;--> statement-breakpoint
CREATE TABLE `topics` (
	`id` text PRIMARY KEY NOT NULL,
	`slug` text NOT NULL,
	`name` text NOT NULL,
	`description` text,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`archived_at` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `topics_slug_unique` ON `topics` (`slug`);--> statement-breakpoint
CREATE INDEX `idx_topics_order` ON `topics` (`archived_at`,`sort_order`);--> statement-breakpoint
CREATE TABLE `users` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`email` text NOT NULL,
	`email_verified` integer DEFAULT false NOT NULL,
	`image` text,
	`role` text DEFAULT 'member' NOT NULL,
	`invited_by_invitation_id` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT "chk_users_role" CHECK("users"."role" IN ('member', 'admin'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `users_email_unique` ON `users` (`email`);--> statement-breakpoint
CREATE INDEX `idx_users_invited_by` ON `users` (`invited_by_invitation_id`);--> statement-breakpoint
CREATE TABLE `verifications` (
	`id` text PRIMARY KEY NOT NULL,
	`identifier` text NOT NULL,
	`value` text NOT NULL,
	`expires_at` integer NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_verifications_identifier` ON `verifications` (`identifier`);