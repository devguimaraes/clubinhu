CREATE TABLE `goal_check_ins` (
	`goal_id` text NOT NULL,
	`week` integer NOT NULL,
	`note` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	PRIMARY KEY(`goal_id`, `week`),
	FOREIGN KEY (`goal_id`) REFERENCES `goals`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `goal_pairs` (
	`id` text PRIMARY KEY NOT NULL,
	`month` text NOT NULL,
	`inviter_id` text NOT NULL,
	`invitee_id` text NOT NULL,
	`accepted_at` integer,
	`ended_at` integer,
	`ended_by_id` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`inviter_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`invitee_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`ended_by_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "chk_goal_pairs_two_people" CHECK("goal_pairs"."inviter_id" <> "goal_pairs"."invitee_id")
);
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_goal_pairs_inviter` ON `goal_pairs` (`inviter_id`,`month`,`invitee_id`);--> statement-breakpoint
CREATE INDEX `idx_goal_pairs_invitee` ON `goal_pairs` (`invitee_id`,`month`);--> statement-breakpoint
CREATE INDEX `idx_goal_pairs_ended_by` ON `goal_pairs` (`ended_by_id`);--> statement-breakpoint
CREATE TABLE `goals` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`month` text NOT NULL,
	`body` text NOT NULL,
	`visibility` text NOT NULL,
	`outcome` text,
	`closed_at` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_goals_user_month` ON `goals` (`user_id`,`month`);--> statement-breakpoint
CREATE INDEX `idx_goals_club` ON `goals` (`month`,`visibility`,"created_at" desc);--> statement-breakpoint
ALTER TABLE `message_reports` ADD `target_type` text DEFAULT 'message' NOT NULL;