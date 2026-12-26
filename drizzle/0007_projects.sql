CREATE TABLE `projects` (
	`post_id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`url` text,
	`in_progress` integer DEFAULT false NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`post_id`) REFERENCES `posts`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `idx_projects_created` ON `projects` ("created_at" desc,"post_id" desc);--> statement-breakpoint
CREATE TRIGGER IF NOT EXISTS `trg_projects_fts_insert`
AFTER INSERT ON `projects`
BEGIN
	UPDATE `posts_fts`
	SET `body` = NEW.`title` || char(10) || (SELECT `body` FROM `posts` WHERE `id` = NEW.`post_id`)
	WHERE `post_id` = NEW.`post_id`;
END;
--> statement-breakpoint
CREATE TRIGGER IF NOT EXISTS `trg_projects_fts_update`
AFTER UPDATE OF `title` ON `projects`
BEGIN
	UPDATE `posts_fts`
	SET `body` = NEW.`title` || char(10) || (SELECT `body` FROM `posts` WHERE `id` = NEW.`post_id`)
	WHERE `post_id` = NEW.`post_id`;
END;
