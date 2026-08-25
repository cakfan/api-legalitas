CREATE TABLE `barcode_legalitas` (
	`id` integer PRIMARY KEY NOT NULL,
	`gtin` text NOT NULL,
	`tipe` text NOT NULL,
	`nomor` text NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `idx_barcode_legalitas_gtin` ON `barcode_legalitas` (`gtin`);--> statement-breakpoint
CREATE UNIQUE INDEX `barcode_legalitas_gtin_tipe_nomor_unique` ON `barcode_legalitas` (`gtin`,`tipe`,`nomor`);--> statement-breakpoint
CREATE TABLE `barcode_produk` (
	`gtin` text PRIMARY KEY NOT NULL,
	`nama_produk` text,
	`merek` text,
	`sumber_mapping` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
