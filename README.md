# API Legalitas — Cek Nomor BPOM & Sertifikat Halal Indonesia

**API gratis dan open source untuk mengecek legalitas produk Indonesia** — validasi nomor registrasi BPOM (MD/ML/NA/NIE) dan sertifikat halal BPJPH secara real-time dari situs resmi pemerintah.

Self-hostable, cache-first, rate-limited. Cocok untuk aplikasi e-commerce, marketplace, atau sistem internal yang perlu memverifikasi legalitas produk sebelum listing atau transaksi.

> **Disclaimer:** Data bersifat publik dari situs resmi pemerintah. **Bukan sumber data otoritatif** — verifikasi selalu ke [cekbpom.pom.go.id](https://cekbpom.pom.go.id) dan [bpjph.halal.go.id](https://bpjph.halal.go.id) untuk kepastian hukum.

---

## Fitur Utama

- **Cek BPOM** — Validasi nomor registrasi BPOM dengan data lengkap (nama produk, produsen, status, tanggal terbit & kadaluarsa)
- **Cek Halal** — Cari sertifikat halal BPJPH berdasarkan nomor sertifikat
- **Bulk Lookup** — Cek hingga 20 nomor sekaligus dalam satu request
- **Search** — Pencarian fuzzy berdasarkan nama produk, merek, atau produsen (lokal cache)
- **Webhook** — Notifikasi otomatis saat produk mendekati masa kadaluarsa
- **Dashboard** — Monitoring status sinkronisasi dan statistik cache
- **Cache-first** — Data di-cache di SQLite, auto-sync setiap jam, expiry 7 hari
- **Rate limiting** — 30 request/menit per IP dengan header `X-RateLimit-*`
- **Self-hostable** — jalankan di server sendiri, tanpa dependensi cloud

## Quick Start

### Prasyarat

- [Bun](https://bun.sh) v1.0+ (bukan npm/yarn/pnpm)

### Instalasi

```bash
git clone https://github.com/your-username/api-legalitas.git
cd api-legalitas
bun install
bun run db:generate
bun run db:migrate
```

### Menjalankan

```bash
bun run dev    # development (auto-reload)
bun run start  # production
```

Server berjalan di `http://localhost:3000`.

### Environment Variables (opsional)

| Variable | Default | Deskripsi |
|----------|---------|-----------|
| `CORS_ORIGIN` | `*` | Origin yang diizinkan untuk CORS |
| `DASHBOARD_API_KEY` | *(kosong)* | API key untuk akses `/api/dashboard` |
| `WEBHOOK_API_KEY` | *(kosong)* | API key untuk akses `/api/webhooks` |

---

## API Reference

Base URL: `http://localhost:3000`

### Cek BPOM

```
GET /api/bpom/:nomor
```

Cari produk berdasarkan nomor registrasi BPOM. Format nomor: `MD` (obat), `ML` (obat tradisional), `NA` (kosmetik), `NIE` (obat keras).

**Contoh:**

```bash
curl http://localhost:3000/api/bpom/NA18261001914
```

**Response 200:**

```json
{
  "sumber": "https://cekbpom.pom.go.id",
  "source": "cache",
  "data": {
    "nomorRegistrasi": "NA18261001914",
    "namaProduk": "Perfect Hair Oil",
    "merek": "MEDIKACARE",
    "kategori": "Kosmetika",
    "status": "Berlaku",
    "tanggalTerbit": "2026-08-19",
    "tanggalKadaluarsa": "2029-08-18",
    "namaProdusen": "MASH MOSHEM INDONESIA, PT",
    "provinsiProdusen": "Jawa Timur"
  },
  "disclaimer": {
    "message": "Data bersifat publik dari situs resmi pemerintah...",
    "sumber": ["https://cekbpom.pom.go.id"]
  }
}
```

**Error:**

| Status | Keterangan |
|--------|-----------|
| 400 | Format nomor BPOM tidak valid |
| 404 | Produk tidak ditemukan |
| 429 | Rate limit terlampaui |
| 502 | Gagal mengakses situs BPOM |

---

### Cek Halal

```
GET /api/halal/:nomor
```

Cari produk berdasarkan nomor sertifikat halal BPJPH. Format: `ID` diikuti digit (contoh: `ID33110079958710826`).

**Contoh:**

```bash
curl http://localhost:3000/api/halal/ID33110079958710826
```

**Response 200:**

```json
{
  "sumber": "https://bpjph.halal.go.id",
  "source": "scraped",
  "totalItems": 1,
  "data": [
    {
      "nomorSertifikat": "ID33110079958710826",
      "namaProduk": "Kerupuk Rambak Udang Selera",
      "namaPelakuUsaha": "SUKARTONO",
      "tanggalTerbitSertifikat": "20 August 2026"
    }
  ]
}
```

---

### Bulk Lookup

```
POST /api/bpom/bulk
POST /api/halal/bulk
```

Cek hingga 20 nomor sekaligus. Request dilakukan secara berurutan (sequential) untuk menghormati rate limit upstream.

**Contoh:**

```bash
curl -X POST http://localhost:3000/api/bpom/bulk \
  -H "Content-Type: application/json" \
  -d '{"nomor": ["NA18261001914", "MD182610001914"]}'
```

**Response 200:**

```json
{
  "sumber": "https://cekbpom.pom.go.id",
  "total": 2,
  "ditemukan": 1,
  "data": [
    { "nomor": "NA18261001914", "source": "cache", "data": { "..." } },
    { "nomor": "MD182610001914", "error": "Tidak ditemukan" }
  ]
}
```

---

### Search

```
GET /api/search/bpom?q=paracetamol
GET /api/search/halal?q=kerupuk
```

Pencarian fuzzy berdasarkan nama produk, merek, atau produsen. Minimal 2 karakter. Hasil dari data cache lokal.

| Parameter | Default | Deskripsi |
|-----------|---------|-----------|
| `q` | *(required)* | Query pencarian (minimal 2 karakter) |
| `limit` | 20 | Maksimal hasil (max 50) |
| `offset` | 0 | Offset untuk paginasi |

---

### Webhook

```
POST   /api/webhooks       — Daftarkan webhook
GET    /api/webhooks        — Lihat semua webhook
DELETE /api/webhooks/:id    — Hapus webhook
```

Webhook mengirim notifikasi POST saat produk dalam cache mendekati masa kadaluarsa.

**Contoh daftar webhook:**

```bash
curl -X POST http://localhost:3000/api/webhooks \
  -H "Content-Type: application/json" \
  -d '{"url": "https://your-site.com/webhook", "hariSebelumKadaluarsa": 30}'
```

---

### Dashboard

```
GET /api/dashboard
```

Statistik sistem: jumlah produk ter-cache, riwayat sinkronisasi, produk yang akan kadaluarsa.

---

## Rate Limiting

- **Batas:** 30 permintaan per menit per IP
- **Headers respons:**
  - `X-RateLimit-Limit` — Batas maksimum
  - `X-RateLimit-Remaining` — Sisa permintaan
  - `X-RateLimit-Reset` — Waktu reset (Unix timestamp)
  - `Retry-After` — Detik hingga bisa request lagi (saat 429)

## Arsitektur & Tech Stack

```
api-legalitas/
├── api/             # Route handler (Hono)
├── scraper/         # Scraper per sumber data (BPOM, BPJPH)
├── services/        # Business logic, cache, normalizer
├── db/              # Schema Drizzle + migrations
└── constants/       # Konfigurasi
```

| Komponen | Teknologi |
|----------|-----------|
| Runtime | [Bun](https://bun.sh) |
| Framework | [Hono](https://hono.dev) |
| Database | SQLite via [Drizzle ORM](https://orm.drizzle.team) |
| Scheduler | Bun `setInterval` (cron hourly) |

## Cara Kerja

1. **Cache-first:** Request pertama scraping langsung dari situs pemerintah, disimpan di SQLite
2. **Auto-sync:** Cron job per jam me-refresh data yang sudah pernah di-query
3. **Rate limit:** Delay 1 detik antar request upstream untuk menghindari ban
4. **Expiry:** Data cache berlaku 7 hari, setelah itu di-scrape ulang
5. **Cleanup:** Sync log otomatis dibersihkan setelah 30 hari

## Lisensi

MIT

## Kontribusi

Kontribusi sangat diterima! Silakan buka issue atau pull request.

```bash
# Clone & install
git clone https://github.com/your-username/api-legalitas.git
cd api-legalitas
bun install

# Run tests
bun run test

# Start dev server
bun run dev
```
