CREATE VIRTUAL TABLE IF NOT EXISTS `posts_fts` USING fts5(
	`post_id` UNINDEXED,
	`body`,
	tokenize='unicode61 remove_diacritics 2'
);
--> statement-breakpoint
CREATE TRIGGER IF NOT EXISTS `trg_posts_fts_insert`
AFTER INSERT ON `posts`
WHEN NEW.`deleted_at` IS NULL
BEGIN
	INSERT INTO `posts_fts` (`post_id`, `body`) VALUES (NEW.`id`, NEW.`body`);
END;
--> statement-breakpoint
CREATE TRIGGER IF NOT EXISTS `trg_posts_fts_update`
AFTER UPDATE OF `id`, `body`, `deleted_at` ON `posts`
BEGIN
	DELETE FROM `posts_fts` WHERE `post_id` = OLD.`id`;
	INSERT INTO `posts_fts` (`post_id`, `body`)
	SELECT NEW.`id`, NEW.`body`
	WHERE NEW.`deleted_at` IS NULL;
END;
--> statement-breakpoint
CREATE TRIGGER IF NOT EXISTS `trg_posts_fts_delete`
AFTER DELETE ON `posts`
BEGIN
	DELETE FROM `posts_fts` WHERE `post_id` = OLD.`id`;
END;
