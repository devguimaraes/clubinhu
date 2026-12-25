CREATE TABLE `live_chat_messages` (
	`id` text PRIMARY KEY NOT NULL,
	`live_session_id` text NOT NULL,
	`author_id` text NOT NULL,
	`body` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`live_session_id`) REFERENCES `live_sessions`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`author_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_live_chat_session_created` ON `live_chat_messages` (`live_session_id`,"created_at" desc,"id" desc);--> statement-breakpoint
CREATE INDEX `idx_live_chat_author` ON `live_chat_messages` (`author_id`);--> statement-breakpoint
CREATE TABLE `live_reminders` (
	`live_session_id` text NOT NULL,
	`user_id` text NOT NULL,
	`created_at` integer NOT NULL,
	PRIMARY KEY(`live_session_id`, `user_id`),
	FOREIGN KEY (`live_session_id`) REFERENCES `live_sessions`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_live_reminders_user` ON `live_reminders` (`user_id`);--> statement-breakpoint
CREATE TABLE `live_sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`guest_name` text NOT NULL,
	`guest_role` text,
	`guest_photo_media_id` text,
	`starts_at` integer NOT NULL,
	`status` text DEFAULT 'scheduled' NOT NULL,
	`youtube_id` text,
	`laugh_count` integer DEFAULT 0 NOT NULL,
	`heart_count` integer DEFAULT 0 NOT NULL,
	`created_by_admin_id` text,
	`opened_at` integer,
	`ended_at` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`guest_photo_media_id`) REFERENCES `media_assets`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`created_by_admin_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "chk_live_sessions_status" CHECK("live_sessions"."status" IN ('scheduled', 'live', 'ended'))
);
--> statement-breakpoint
CREATE INDEX `idx_live_sessions_status_start` ON `live_sessions` (`status`,`starts_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `uq_live_sessions_one_live` ON `live_sessions` (`status`) WHERE "live_sessions"."status" = 'live';--> statement-breakpoint
CREATE TABLE `saved_posts` (
	`user_id` text NOT NULL,
	`post_id` text NOT NULL,
	`created_at` integer NOT NULL,
	PRIMARY KEY(`user_id`, `post_id`),
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`post_id`) REFERENCES `posts`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_saved_posts_user_created` ON `saved_posts` (`user_id`,"created_at" desc);--> statement-breakpoint
ALTER TABLE `profiles` ADD `notices_seen_at` integer;--> statement-breakpoint
UPDATE `profiles` SET `notices_seen_at` = CAST(unixepoch() * 1000 AS INTEGER);
