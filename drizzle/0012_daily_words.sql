-- Uma palavra por dia. As que ainda nao estrearam, na mesma ordem, passam para
-- as proximas meias-noites de Brasilia (UTC-3). A que esta no ar nao muda.
-- A data e unica: passar por valores negativos evita que duas se cruzem.
UPDATE `word_rounds` SET `starts_at` = -`starts_at`
WHERE `starts_at` > strftime('%s', 'now') * 1000;
--> statement-breakpoint
UPDATE `word_rounds`
SET `starts_at` = (((strftime('%s', 'now') - 10800) / 86400 + `queue`.`position`) * 86400 + 10800) * 1000
FROM (
	SELECT `id`, row_number() OVER (ORDER BY `starts_at` DESC) AS `position`
	FROM `word_rounds`
	WHERE `starts_at` < 0
) AS `queue`
WHERE `word_rounds`.`id` = `queue`.`id`;
