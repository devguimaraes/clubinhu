CREATE TABLE `mentions` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`post_id` text NOT NULL,
	`comment_id` text,
	`handle` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`post_id`) REFERENCES `posts`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`comment_id`) REFERENCES `comments`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_mentions_user_created` ON `mentions` (`user_id`,"created_at" desc);--> statement-breakpoint
CREATE INDEX `idx_mentions_post` ON `mentions` (`post_id`,`comment_id`);--> statement-breakpoint
CREATE INDEX `idx_mentions_comment` ON `mentions` (`comment_id`);