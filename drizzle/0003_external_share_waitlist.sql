CREATE TABLE `waitlist_entries` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`email` text NOT NULL,
	`consented_at` integer NOT NULL,
	`invitation_id` text,
	`invited_at` integer,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`invitation_id`) REFERENCES `invitations`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `waitlist_entries_email_unique` ON `waitlist_entries` (`email`);--> statement-breakpoint
CREATE INDEX `idx_waitlist_entries_queue` ON `waitlist_entries` (`invited_at`,`created_at`);--> statement-breakpoint
ALTER TABLE `posts` ADD `allow_external_share` integer DEFAULT false NOT NULL;