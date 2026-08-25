export const BPOM_BASE_URL = "https://cekbpom.pom.go.id";
export const BPOM_LIST_ENDPOINT = `${BPOM_BASE_URL}/produk-dt/all`;
export const BPOM_DETAIL_ENDPOINT = `${BPOM_BASE_URL}/produk`;

export const HALAL_BASE_URL = "https://bpjph.halal.go.id";
export const HALAL_SEARCH_ENDPOINT = `${HALAL_BASE_URL}/cari/sertifikat`;

export const CACHE_MAX_AGE_HARI = 7;
export const SYNC_LOG_MAX_AGE_HARI = 30;
export const REQUEST_TIMEOUT_MS = 30_000;
export const RATE_LIMIT_DELAY_MS = 1_000;
export const API_KEY_HEADER = "x-api-key";
export const API_KEY_DASHBOARD = process.env.DASHBOARD_API_KEY ?? "";
export const API_KEY_WEBHOOK = process.env.WEBHOOK_API_KEY ?? "";
export const CORS_ORIGIN = process.env.CORS_ORIGIN ?? "*";
export const IP_PRIVATE_REGEX = /^(127\.|10\.|172\.(1[6-9]|2\d|3[01])\.|192\.168\.|169\.254\.|0\.|localhost|\[::1\])/;

// Nilai kolom tipe di tabel barcode_legalitas — harus konsisten dengan
// kontrak client (docs/api-barcode-contract.md di repo HalalMUI).
export const TIPE_LEGALITAS_HALAL = "halal";
export const TIPE_LEGALITAS_BPOM = "bpom";

// Asal-usul baris mapping barcode, untuk audit kualitas data.
export const SUMBER_MAPPING_OFF_SEED = "off_seed";
export const SUMBER_MAPPING_MANUAL = "manual";

// Sumber data seed barcode: Open Food Facts (lisensi ODbL — wajib
// atribusi, lihat README bagian Barcode).
export const OPENFOODFACTS_BASE_URL = "https://world.openfoodfacts.org";
export const OFF_SEED_FIELDS = "code,product_name,brands";
export const OFF_SEED_PAGE_SIZE = 100;
// Delay antar halaman sengaja besar: OFF memasang proteksi bot yang
// membalas 503 kalau fetch beruntun terlalu cepat (terjadi nyata saat
// delay 1 detik). Seed memang dirancang berjalan bertahap, bukan sekali
// habis, jadi kecepatan bukan prioritas.
export const OFF_SEED_DELAY_MS = 5_000;

// Verifikasi silang GTIN -> nomor legalitas hanya diterima bila skor
// kecocokan token nama+merek mencapai ambang ini DAN kandidatnya tunggal.
// Sengaja ketat: false positive lebih berbahaya daripada data kosong.
export const AMBANG_SKOR_KECOCOKAN_BARCODE = 0.7;
export const BATAS_KANDIDAT_QUERY_BARCODE = 50;

// Nama produk dari hasil audit seed ternyata sering terlalu generik
// ("Daging", "sosis") sehingga cocok ke sertifikat produk lain yang
// kebetulan mengandung token sama. Auto-link ditolak bila nama sumber
// punya token unik lebih sedikit dari nilai ini — masuk laporan kurasi.
export const JUMLAH_TOKEN_SUMBER_MINIMAL_BARCODE = 3;
