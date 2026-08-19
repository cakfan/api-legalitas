# PRD — api-legalitas

## Latar Belakang
Developer e-commerce, marketplace, dan aplikasi UMKM di Indonesia sering butuh memverifikasi legalitas produk (izin edar BPOM, sertifikat halal) secara programatik — misalnya untuk validasi saat seller mengunggah produk atau menampilkan badge terverifikasi. Saat ini tidak ada API publik yang terstruktur dan stabil untuk kebutuhan ini; opsi yang ada adalah pengecekan manual satu per satu di situs resmi, atau scraping mandiri yang rawan rapuh karena struktur situs sumber sering berubah.

## Tujuan
Menyediakan API agregator open source, self-hostable, yang memudahkan developer mengecek status legalitas produk (BPOM dan sertifikat halal BPJPH) tanpa perlu scraping sendiri.

## Non-Tujuan (Out of Scope MVP)
- Bukan sumber data otoritatif — hanya agregator/mirror data publik
- Tidak menyediakan verifikasi real-time terjamin 100% akurat
- Tidak ada dashboard admin di MVP
- Tidak ada webhook/notifikasi expired di MVP
- Tidak ada bulk import di MVP

## Sumber Data
| Sumber | Data | Catatan |
|---|---|---|
| cekbpom.pom.go.id | Nomor registrasi BPOM (MD/ML/NIE), nama produk, produsen, status | Publik, tanpa API resmi — perlu scraping |
| bpjph.halal.go.id | Nomor sertifikat halal, masa berlaku, status aktif/kadaluarsa | Publik, server-side rendered Next.js. BPJPH (Kemenag) adalah otoritas penerbit resmi sejak UU No. 33/2014, bukan MUI langsung — MUI kini berperan di fatwa/audit |

## Fitur MVP
1. **Cari produk berdasarkan nomor BPOM** → nama produk, produsen, kategori, status
2. **Cari produk berdasarkan nomor sertifikat halal** → nama produk, masa berlaku, status aktif/expired
3. **Cache lokal hasil scraping** (SQLite) dengan sinkronisasi berkala, bukan hit live setiap request

## Fitur v2 (Belum Diprioritaskan)
- Search by nama produk (fuzzy search)
- Webhook notifikasi sertifikat/izin mendekati kadaluarsa
- Bulk lookup (banyak nomor sekaligus)

## Tantangan Teknis
1. **Legalitas & etika scraping** — perlu strategi cache-first, rate limiting sopan ke situs sumber, dan disclaimer jelas bahwa ini bukan data resmi real-time
2. **Endpoint internal BPOM** — DataTables server-side dengan CSRF token (Laravel), filter `product_name`/`manufacturer_name` tidak berfungsi (server-side limitation), hanya `product_register` yang reliable
3. **BPJPH Next.js RSC** — data ter-embed di React Server Components payload, perlu HTML parsing untuk extract JSON dari RSC script tags
4. **Update data berkala** — cron job untuk sinkronisasi ulang data yang sudah di-cache
5. **Perbedaan format nomor** — BPOM (MD/ML/NA + digit) dan sertifikat halal BPJPH punya format berbeda, masing-masing butuh parser/normalizer sendiri

## Positioning & Disclaimer
- Dinyatakan eksplisit sebagai **unofficial aggregator**, bukan sumber otoritatif
- Setiap respons API menyertakan link ke sumber resmi untuk verifikasi final
- Tidak mengklaim akurasi real-time 100%

## Tech Stack
- Bun + Hono (API server)
- SQLite + Drizzle ORM (cache data hasil scraping)
- Cron scheduler (Bun/node-cron) untuk sinkronisasi berkala
- Scraper layer dipisah dari API layer agar mudah dirawat saat struktur situs sumber berubah

## Target Pengguna Awal
Personal use / riset dulu, sebagai showcase project open source (pola sama dengan project-project sebelumnya).