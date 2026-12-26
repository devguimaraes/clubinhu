CREATE TABLE `word_plays` (
	`round_id` text NOT NULL,
	`user_id` text NOT NULL,
	`guesses` text DEFAULT '[]' NOT NULL,
	`finished_at` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	PRIMARY KEY(`round_id`, `user_id`),
	FOREIGN KEY (`round_id`) REFERENCES `word_rounds`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_word_plays_user` ON `word_plays` (`user_id`);--> statement-breakpoint
CREATE TABLE `word_rounds` (
	`id` text PRIMARY KEY NOT NULL,
	`word` text NOT NULL,
	`explanation` text NOT NULL,
	`starts_at` integer NOT NULL,
	`post_id` text,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`post_id`) REFERENCES `posts`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_word_rounds_starts_at` ON `word_rounds` (`starts_at`);