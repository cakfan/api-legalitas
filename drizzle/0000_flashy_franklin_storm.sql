CREATE TABLE `produk_bpom` (
	`id` integer PRIMARY KEY NOT NULL,
	`product_id` text NOT NULL,
	`class_id` text NOT NULL,
	`category` text,
	`application` text,
	`product_register` text NOT NULL,
	`product_name` text NOT NULL,
	`product_brands` text,
	`product_package` text,
	`product_form` text,
	`status` text NOT NULL,
	`product_date` text,
	`product_expired` text,
	`manufacturer_name` text,
	`manufacturer_address` text,
	`manufacturer_district_detail` text,
	`manufacturer_province_detail` text,
	`manufacturer_country_detail` text,
	`registrar` text,
	`registrar_add` text,
	`registrar_npwp` text,
	`url_masyarakat` text,
	`url_nakes` text,
	`ingredients` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `produk_bpom_product_register_unique` ON `produk_bpom` (`product_register`);--> statement-breakpoint
CREATE TABLE `produk_halal` (
	`id` text PRIMARY KEY NOT NULL,
	`nama_produk` text NOT NULL,
	`foto` text,
	`nama_pelaku_usaha` text,
	`nib` text,
	`jenis_layanan` text,
	`jenis_produk` text,
	`no_sertifikat` text NOT NULL,
	`tgl_terbit_sertifikat` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `produk_halal_no_sertifikat_unique` ON `produk_halal` (`no_sertifikat`);--> statement-breakpoint
CREATE TABLE `sync_log` (
	`id` integer PRIMARY KEY NOT NULL,
	`sumber` text NOT NULL,
	`nomor_registrasi` text NOT NULL,
	`status` text NOT NULL,
	`error_message` text,
	`synced_at` integer NOT NULL
);
