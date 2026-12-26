ALTER TABLE `posts` ADD `segment` text;--> statement-breakpoint
CREATE INDEX `idx_posts_segment_feed` ON `posts` (`segment`,`deleted_at`,"pinned_at" desc,"created_at" desc,"id" desc);--> statement-breakpoint
ALTER TABLE `profiles` ADD `segments` text DEFAULT '[]' NOT NULL;