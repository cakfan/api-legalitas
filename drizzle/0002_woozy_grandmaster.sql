CREATE TABLE `api_keys` (
	`id` integer PRIMARY KEY NOT NULL,
	`key` text NOT NULL,
	`nama` text NOT NULL,
	`scope` text DEFAULT '*' NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `api_keys_key_unique` ON `api_keys` (`key`);