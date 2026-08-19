# ROADMAP — api-legalitas

## Fase 0 — Riset & Validasi ✅
- [x] Investigasi struktur situs cekbpom.pom.go.id — cek apakah ada endpoint internal (dipakai frontend) yang bisa dipakai langsung tanpa scraping HTML
- [x] Investigasi struktur situs cekhalal.bpjph.go.id — cek mekanisme pencarian, captcha, rate limit
- [x] Tentukan strategi scraping final (headless browser vs endpoint internal vs hybrid)
- [x] Review ToS/aturan penggunaan data di kedua situs sumber

### Hasil Riset Fase 0

#### BPOM (`cekbpom.pom.go.id`)
- **Endpoint internal ditemukan**: `POST /produk-dt/all` (DataTables server-side)
- **Detail**: `GET /produk/{productId}/{applicationId}/detail` (HTML response)
- **Auth**: CSRF token dari `<meta>` + session cookies (Laravel)
- **Filter yang berfungsi**: `product_register` (exact), `status`, date ranges
- **Filter tidak berfungsi**: `product_name`, `manufacturer_name`, `query` (return 0 results)
- **Total produk**: 666.259
- **Tanpa captcha, tanpa rate limit yang ketat**
- **Strategi**: HTTP POST + CSRF token extraction + session management

#### BPJPH (`bpjph.halal.go.id`)
- **Catatan**: `cekhalal.bpjph.go.id` tidak ada (DNS tidak ditemukan), PRD salah URL
- **URL sebenarnya**: `https://bpjph.halal.go.id`
- **Mekanisme pencarian**: Server-side rendered Next.js (React Server Components)
- **Search URL**: `GET /cari/sertifikat?produk=...&produsen=...&no_regis=...`
- **Data embedded di RSC payload** (tidak perlu browser headless)
- **Struktur data**: `foto`, `id`, `nama_produk`, `pelaku_usaha`, `sertifikat` (no_sertifikat, tgl_terbit_sertifikat)
- **Pagination**: `currentPage`, `totalItems`, `pageSize`, `totalPages`
- **Tanpa captcha, tanpa rate limit yang ketat**
- **Strategi**: HTTP GET + RSC HTML parsing

#### ToS Review
- Tidak ditemukan ToS/kebijakan privasi di kedua situs sumber
- Situs pemerintah Indonesia umumnya tidak memiliki ToS eksplisit
- Data bersifat publik (informatics BPOM & halal certificate data)

#### Strategi Final
| Situs | Metode | Catatan |
|-------|--------|---------|
| BPOM | HTTP POST + CSRF + session | `product_register` adalah kunci lookup paling reliable |
| BPJPH | HTTP GET + RSC parse | Server-side rendered, tidak perlu browser |

## Fase 1 — Setup Project ✅
- [x] Init project Bun + Hono
- [x] Setup SQLite + Drizzle ORM (skema: produk_bpom, produk_halal, sync_log)
- [x] Setup AGENTS.md (konvensi: kebab-case, thin API routes, business logic terpisah, no magic numbers)
- [x] Setup struktur folder: scraper/, api/, db/

## Fase 2 — Scraper Layer ✅
- [x] Scraper BPOM: input nomor registrasi → output data produk terstruktur
- [x] Scraper Halal BPJPH: input nomor sertifikat → output data sertifikat terstruktur
- [x] Normalizer/parser format nomor BPOM (MD/ML/NA)
- [x] Normalizer/parser format nomor sertifikat halal BPJPH
- [x] Error handling untuk nomor tidak ditemukan / situs sumber down

## Fase 3 — Cache & Sync ✅
- [x] Simpan hasil scraping ke SQLite (cache-first)
- [x] Cron job sinkronisasi berkala untuk data yang sudah pernah di-query
- [x] Kebijakan cache expiry (misal: refresh jika data lebih tua dari X hari)

## Fase 4 — API Layer (MVP) ✅
- [x] `GET /bpom/:nomor` — cari produk berdasarkan nomor BPOM
- [x] `GET /halal/:nomor` — cari produk berdasarkan nomor sertifikat halal
- [x] Response selalu menyertakan disclaimer + link sumber resmi
- [x] Rate limiting dasar untuk API publik
- [x] Dokumentasi API (README + contoh request/response)

## Fase 5 — Testing & Release ✅
- [x] Unit test untuk parser/normalizer
- [x] Integration test untuk endpoint utama
- [x] Publish ke GitHub dengan README lengkap (disclaimer, cara pakai, cara self-host)

## Fase 6 — v2 (Belum Diprioritaskan)
- [x] Bulk lookup endpoint
- [x] Search by nama produk (fuzzy search via local cache)
- [ ] Webhook notifikasi mendekati kadaluarsa
- [ ] Dashboard monitoring status sync