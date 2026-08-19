# api-legalitas

API agregator legalitas produk Indonesia (BPOM & Halal). Self-hostable, open source.

## Disclaimer

Data bersifat publik dari situs resmi pemerintah. **Bukan sumber data otoritatif** — verifikasi selalu ke sumber resmi untuk kepastian hukum.

## Instalasi

```bash
bun install
bun run db:generate
bun run db:migrate
```

## Menjalankan

```bash
bun run dev    # development (auto-reload)
bun run start  # production
```

Server berjalan di `http://localhost:3000`.

## API Endpoints

### `GET /api/bpom/:nomor`

Cari produk berdasarkan nomor registrasi BPOM.

**Parameter:**
- `:nomor` — Nomor registrasi BPOM (MD/ML/NA/NIE)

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
    "productId": "MAZA-3583664286",
    "kelasId": "12",
    "kategori": "Kosmetika",
    "aplikasi": "Notifikasi Kosmetika",
    "nomorRegistrasi": "NA18261001914",
    "namaProduk": "Perfect Hair Oil",
    "merek": "MEDIKACARE",
    "kemasan": "Blister, 2.8 mL",
    "bentukSediaan": "Cairan Kental",
    "status": "Berlaku",
    "tanggalTerbit": "2026-08-19",
    "tanggalKadaluarsa": "2029-08-18",
    "namaProdusen": "MASH MOSHEM INDONESIA, PT",
    "alamatProdusen": "Jl Raya Blitar No. 14 RT. 01 RW.01 Desa/Kec. Rejotangan",
    "kabupatenProdusen": "Kab Tulungagung",
    "provinsiProdusen": "Jawa Timur",
    "negaraProdusen": "INDONESIA",
    "namaPendaftar": "MASH MOSHEM INDONESIA, PT",
    "bahanAktif": ""
  },
  "disclaimer": {
    "message": "Data bersifat publik dari situs resmi pemerintah. Bukan sumber data otoritatif — verifikasi selalu ke sumber resmi untuk kepastian hukum.",
    "sumber_bpom": "https://cekbpom.pom.go.id"
  }
}
```

**Response 400 (format tidak valid):**

```json
{
  "error": "Format nomor BPOM tidak valid",
  "contoh": "MD182610001914, NA18260110032, ML202610001914"
}
```

**Response 404 (tidak ditemukan):**

```json
{
  "error": "Produk tidak ditemukan",
  "nomor": "MD000000000000",
  "sumber": "https://cekbpom.pom.go.id"
}
```

---

### `GET /api/halal/:nomor`

Cari produk berdasarkan nomor sertifikat halal BPJPH.

**Parameter:**
- `:nomor` — Nomor sertifikat halal (format: ID + digit)

**Contoh:**

```bash
curl http://localhost:3000/api/halal/ID33110079958710826
```

**Response 200:**

```json
{
  "sumber": "https://bpjph.halal.go.id",
  "source": "scraped",
  "totalItems": 2,
  "data": [
    {
      "id": "f03595bf-5e5e-4fd2-bdb3-de37b823d41f",
      "namaProduk": "Kerupuk Rambak Udang Selera",
      "foto": "f0158d64-...png",
      "namaPelakuUsaha": "SUKARTONO",
      "nib": "",
      "jenisLayanan": "-",
      "jenisProduk": "-",
      "nomorSertifikat": "ID33110079958710826",
      "tanggalTerbitSertifikat": "20 August 2026"
    }
  ],
  "disclaimer": {
    "message": "Data bersifat publik dari situs resmi pemerintah. Bukan sumber data otoritatif — verifikasi selalu ke sumber resmi untuk kepastian hukum.",
    "sumber_halal": "https://bpjph.halal.go.id"
  }
}
```

---

## Rate Limiting

- **Batas:** 30 permintaan per menit per IP
- **Headers:**
  - `X-RateLimit-Limit` — Batas maksimum
  - `X-RateLimit-Remaining` — Sisa permintaan
  - `X-RateLimit-Reset` — Waktu reset (Unix timestamp)
  - `Retry-After` — Detik hingga bisa request lagi (saat 429)

## Cache & Sync

- Data di-cache di SQLite dengan expiry 7 hari
- Cron job sinkronisasi berkala untuk data yang sudah pernah di-query
- Field `source` pada response menunjukkan `"cache"` atau `"scraped"`

## Tech Stack

- [Bun](https://bun.sh) — Runtime
- [Hono](https://hono.dev) — Web framework
- [Drizzle ORM](https://orm.drizzle.team) — Database ORM
- SQLite — Cache storage

## Lisensi

MIT
