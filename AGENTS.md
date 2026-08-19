# AGENTS.md — api-legalitas

Konvensi dan aturan kerja untuk AI coding agent yang membantu di project ini.

## Konvensi Penamaan

- **Nama file:** kebab-case (misal: `bpom-scraper.ts`, `halal-normalizer.ts`)
- **Nama variabel & fungsi:** harus deskriptif dan mencerminkan isi/perilaku sebenarnya, bukan singkatan ambigu.
  - Hindari: `d`, `res`, `tmp`, `data2`, `handleClick2`
  - Gunakan: `nomorRegistrasiBpom`, `hasilPencarianHalal`, `normalisasiNomorSertifikat`
  - Boolean diberi prefix jelas: `isExpired`, `hasValidFormat`, bukan `expired` atau `valid` saja
  - Fungsi diberi nama sebagai kata kerja yang menjelaskan aksinya: `fetchProdukByNomorBpom`, bukan `getData` atau `process`
- Tidak ada singkatan yang tidak umum tanpa penjelasan di komentar (singkatan domain resmi seperti `bpom`, `bpjph` boleh dipakai apa adanya karena sudah jadi istilah baku)

## Kode Bersih & Best Practice

- **Single source of truth** — tidak ada duplikasi logic atau data. Jika ada dua tempat yang butuh validasi format nomor BPOM, buat satu fungsi shared, jangan copy-paste.
- **Thin API routes** — route/handler hanya menangani parsing request & format response; business logic (scraping, normalisasi, query cache) hidup di layer terpisah (`services/`, `lib/`, dsb).
- **No magic numbers/strings** — nilai seperti durasi cache expiry, rate limit, format regex, harus jadi konstanta bernama di satu tempat (`constants.ts`), bukan angka/string hardcoded tersebar di banyak file.
- **Explicit error handling** — setiap operasi yang bisa gagal (scraping timeout, nomor tidak ditemukan, situs sumber down, parsing gagal) harus ditangani secara eksplisit dengan pesan error yang jelas, bukan silent fail atau generic try-catch tanpa konteks.
- **Return structured result, bukan throw untuk kasus "tidak ditemukan"** — nomor yang tidak ditemukan bukan exception, tapi hasil valid dengan status `not_found`. Reserve exception/throw untuk kegagalan sistem (network error, parsing gagal karena situs berubah struktur).
- **Fungsi kecil dan fokus** — satu fungsi melakukan satu hal. Jika sebuah fungsi scraping juga melakukan normalisasi dan validasi sekaligus, pecah jadi fungsi terpisah yang masing-masing bisa ditest sendiri.
- **Tipe eksplisit** — semua fungsi publik (exported) punya tipe parameter dan return value yang eksplisit, tidak mengandalkan inference implisit untuk API publik.
- **Tests colocated dengan source file** — `bpom-scraper.ts` diuji di `bpom-scraper.test.ts` di folder yang sama, memudahkan maintenance saat logic berubah.
- **Comment menjelaskan "mengapa", bukan "apa"** — terutama untuk workaround scraping (misal kenapa suatu selector dipilih, kenapa ada delay tertentu untuk menghindari rate limit).

## Struktur Project

- `scraper/` — logic scraping mentah per sumber data (BPOM, BPJPH), terisolasi agar mudah diperbaiki saat struktur situs sumber berubah tanpa menyentuh layer lain
- `services/` — business logic: normalisasi, validasi format, orkestrasi cache-first lookup
- `api/` — route handler Hono, tipis, hanya delegasi ke services/
- `db/` — skema Drizzle ORM dan query database

## Tech Stack (Reminder)

- Bun (bukan npm/yarn/pnpm)
- Hono untuk API server
- SQLite + Drizzle ORM untuk cache
- Cron scheduler untuk sinkronisasi berkala

## Prinsip Umum

- Prioritaskan keterbacaan kode di atas kepintaran/keringkasan berlebihan — kode yang mudah dipahami orang lain (atau diri sendiri 6 bulan lagi) mengurangi risiko bug saat maintenance.
- Setiap perubahan pada scraper harus mempertimbangkan bahwa situs sumber bisa berubah struktur sewaktu-waktu — desain kode agar kegagalan terdeteksi cepat (fail fast dengan pesan jelas), bukan gagal diam-diam.