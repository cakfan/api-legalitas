import {
  index,
  integer,
  sqliteTable,
  text,
  unique,
} from "drizzle-orm/sqlite-core";

export const produkBpom = sqliteTable("produk_bpom", {
  id: integer("id").primaryKey(),
  productId: text("product_id").notNull(),
  kelasId: text("class_id").notNull(),
  kategori: text("category"),
  aplikasi: text("application"),
  nomorRegistrasi: text("product_register").notNull().unique(),
  namaProduk: text("product_name").notNull(),
  merek: text("product_brands"),
  kemasan: text("product_package"),
  bentukSediaan: text("product_form"),
  status: text("status").notNull(),
  tanggalTerbit: text("product_date"),
  tanggalKadaluarsa: text("product_expired"),
  namaProdusen: text("manufacturer_name"),
  alamatProdusen: text("manufacturer_address"),
  kabupatenProdusen: text("manufacturer_district_detail"),
  provinsiProdusen: text("manufacturer_province_detail"),
  negaraProdusen: text("manufacturer_country_detail"),
  namaPendaftar: text("registrar"),
  alamatPendaftar: text("registrar_add"),
  npwpPendaftar: text("registrar_npwp"),
  urlMasyarakat: text("url_masyarakat"),
  urlNakes: text("url_nakes"),
  bahanAktif: text("ingredients"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
});

export const produkHalal = sqliteTable("produk_halal", {
  id: text("id").primaryKey(),
  namaProduk: text("nama_produk").notNull(),
  foto: text("foto"),
  namaPelakuUsaha: text("nama_pelaku_usaha"),
  nib: text("nib"),
  jenisLayanan: text("jenis_layanan"),
  jenisProduk: text("jenis_produk"),
  nomorSertifikat: text("no_sertifikat").notNull().unique(),
  tanggalTerbitSertifikat: text("tgl_terbit_sertifikat"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
});

export const syncLog = sqliteTable("sync_log", {
  id: integer("id").primaryKey(),
  sumber: text("sumber").notNull(),
  nomorRegistrasi: text("nomor_registrasi").notNull(),
  status: text("status").notNull(),
  errorMessage: text("error_message"),
  syncedAt: integer("synced_at", { mode: "timestamp" }).notNull(),
});

export const webhooks = sqliteTable("webhooks", {
  id: integer("id").primaryKey(),
  url: text("url").notNull(),
  event: text("event").notNull(),
  hariSebelumKadaluarsa: integer("hari_sebelum_kadaluarsa").default(30),
  aktif: integer("aktif", { mode: "boolean" }).default(true),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
});

export const apiKeys = sqliteTable("api_keys", {
  id: integer("id").primaryKey(),
  key: text("key").notNull().unique(),
  nama: text("nama").notNull(),
  scope: text("scope").notNull().default("*"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
});

// Pemetaan GTIN (kanonik EAN-13/EAN-8) -> info produk hasil seed/kurasi.
// Baris hanya dibuat bila minimal ada satu link legalitas terverifikasi,
// sehingga endpoint barcode selalu 200 dengan data[] tidak kosong.
export const barcodeProduk = sqliteTable("barcode_produk", {
  gtin: text("gtin").primaryKey(),
  namaProduk: text("nama_produk"),
  merek: text("merek"),
  sumberMapping: text("sumber_mapping").notNull(),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
});

// Link GTIN ke nomor legalitas. tipe dibatasi "halal" | "bpom"
// (divalidasi di layer service, bukan di level DB).
export const barcodeLegalitas = sqliteTable(
  "barcode_legalitas",
  {
    id: integer("id").primaryKey(),
    gtin: text("gtin").notNull(),
    tipe: text("tipe").notNull(),
    nomor: text("nomor").notNull(),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  },
  (tabel) => ({
    unikGtinTipeNomor: unique().on(tabel.gtin, tabel.tipe, tabel.nomor),
    indeksGtin: index("idx_barcode_legalitas_gtin").on(tabel.gtin),
  })
);
