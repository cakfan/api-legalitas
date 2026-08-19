CREATE TABLE `webhooks` (
	`id` integer PRIMARY KEY NOT NULL,
	`url` text NOT NULL,
	`event` text NOT NULL,
	`hari_sebelum_kadaluarsa` integer DEFAULT 30,
	`aktif` integer DEFAULT true,
	`created_at` integer NOT NULL
);
