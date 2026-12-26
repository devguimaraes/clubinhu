CREATE TABLE `conversations` (
	`id` text PRIMARY KEY NOT NULL,
	`first_user_id` text NOT NULL,
	`second_user_id` text NOT NULL,
	`first_seen_at` integer,
	`second_seen_at` integer,
	`revision` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`first_user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`second_user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "chk_conversations_order" CHECK("conversations"."first_user_id" < "conversations"."second_user_id")
);
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_conversations_pair` ON `conversations` (`first_user_id`,`second_user_id`);--> statement-breakpoint
CREATE INDEX `idx_conversations_second` ON `conversations` (`second_user_id`);--> statement-breakpoint
CREATE TABLE `direct_messages` (
	`id` text PRIMARY KEY NOT NULL,
	`conversation_id` text NOT NULL,
	`author_id` text NOT NULL,
	`body` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`conversation_id`) REFERENCES `conversations`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`author_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_direct_messages_conversation` ON `direct_messages` (`conversation_id`,"created_at" desc,"id" desc);--> statement-breakpoint
CREATE INDEX `idx_direct_messages_author` ON `direct_messages` (`author_id`);--> statement-breakpoint
CREATE TABLE `member_blocks` (
	`blocker_id` text NOT NULL,
	`blocked_id` text NOT NULL,
	`created_at` integer NOT NULL,
	PRIMARY KEY(`blocker_id`, `blocked_id`),
	FOREIGN KEY (`blocker_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`blocked_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_member_blocks_blocked` ON `member_blocks` (`blocked_id`);--> statement-breakpoint
CREATE TABLE `message_reports` (
	`id` text PRIMARY KEY NOT NULL,
	`reporter_user_id` text,
	`author_user_id` text NOT NULL,
	`message_id` text NOT NULL,
	`body` text NOT NULL,
	`reason_category` text NOT NULL,
	`details` text,
	`status` text DEFAULT 'open' NOT NULL,
	`resolved_by_admin_id` text,
	`resolved_at` integer,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`reporter_user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`author_user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`resolved_by_admin_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `idx_message_reports_status` ON `message_reports` (`status`,"created_at" desc);--> statement-breakpoint
CREATE INDEX `idx_message_reports_reporter` ON `message_reports` (`reporter_user_id`);--> statement-breakpoint
CREATE INDEX `idx_message_reports_author` ON `message_reports` (`author_user_id`);