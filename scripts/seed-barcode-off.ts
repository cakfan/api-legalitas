/**
 * Seed tabel barcode_produk/barcode_legalitas dari Open Food Facts,
 * dirancang berjalan BERTAHAP: setiap eksekusi memproses sejumlah
 * halaman lalu menyimpan progres, sehingga eksekusi berikutnya lanjut
 * dari halaman setelahnya (aman diulang berkala).
 *
 * Cara kerja per halaman produk OFF (pasar Indonesia):
 *   1. Normalisasi + validasi checksum GTIN (buang yang tidak valid).
 *   2. Lewati GTIN yang sudah ada di DB agar skrip aman di-resume.
 *   3. Cari kandidat di cache lokal produk_halal & produk_bpom
 *      (LIKE berbasis token nama), lalu hitung skor kecocokan token.
 *   4. Auto-link HANYA bila kandidat per tipe tunggal dan skor >= ambang.
 *      Sisanya masuk laporan CSV untuk kurasi manual — tidak masuk DB,
 *      supaya endpoint /api/barcode tidak pernah mengembalikan data [].
 *
 * Progres disimpan di file JSON (default sebelah file DB). Dry-run tidak
 * pernah menggeser progres. Urutan halaman OFF bisa bergeser antar hari;
 * duplikasi sudah tertangani lewat cek "sudah ada di DB".
 *
 * Pemakaian:
 *   bun run seed:barcode                       # lanjut dari progres terakhir
 *   bun run scripts/seed-barcode-off.ts --max-pages 5 --start-page 12
 *   bun run scripts/seed-barcode-off.ts --dry-run
 *
 * Atribusi ODbL Open Food Facts wajib dicantumkan di README.
 */
import { sql } from "drizzle-orm";
import { readFileSync, writeFileSync } from "node:fs";
import { db } from "../db/index.ts";
import { barcodeProduk } from "../db/schema.ts";
import { parseGtin } from "../services/normalizer-gtin.ts";
import { cariKandidatLegalitasLokal, tokenUnik } from "../services/barcode-matcher.ts";
import {
  ambilMappingBarcode,
  simpanMappingBarcode,
  type KandidatLegalitasBarcode,
} from "../services/cache-barcode.ts";
import {
  JUMLAH_TOKEN_SUMBER_MINIMAL_BARCODE,
  OFF_SEED_DELAY_MS,
  OFF_SEED_FIELDS,
  OFF_SEED_PAGE_SIZE,
  OPENFOODFACTS_BASE_URL,
  SUMBER_MAPPING_OFF_SEED,
} from "../constants/index.ts";

const IDENTITAS_USER_AGENT = "api-legalitas-seed/0.1 (github.com/user/api-legalitas)";

// File progres resume — relatif terhadap CWD. Di produksi exec selalu
// dengan CWD /data sehingga file ini ikut tersimpan di volume.
const NAMA_FILE_PROGRES = "seed-barcode-progress.json";

// Satu halaman dicoba ulang maksimal sekali dengan jeda panjang; kalau
// tetap 503 berarti proteksi bot OFF aktif — hentikan run ini, lanjut
// lagi di eksekusi berikutnya (jangan memaksa).
const PERCOBAAN_HALAMAN_MAKS = 2;
const JEDA_COBA_ULANG_MS = 15_000;

type ProgresSeed = {
  halamanTerakhirDiproses: number;
  diperbaruiPada: string;
};

type ProdukOff = {
  code?: string;
  product_name?: string;
  brands?: string;
};

type BarisLaporan = {
  gtin: string;
  namaProdukOff: string;
  merekOff: string;
  alasan: "tanpa_kandidat" | "kandidat_ambigu" | "nama_terlalu_generik";
  detailKandidat: string;
};

type RingkasanSeed = {
  totalProdukOff: number;
  gtinValid: number;
  sudahAdaDiDb: number;
  terlinkHalal: number;
  terlinkBpom: number;
  tanpaKandidat: number;
  kandidatAmbigu: number;
  namaGenerik: number;
};

// Sampel link sukses dicetak di akhir untuk audit presisi manual
// (bandingkan nama produk vs nomor legalitas lewat endpoint publik).
const MAKS_SAMPL_AUDIT = 15;
const sampelAudit: string[] = [];

function bacaArgumenCli(flag: string): string | undefined {
  const indeks = process.argv.indexOf(flag);
  return indeks !== -1 ? process.argv[indeks + 1] : undefined;
}

function punyaFlag(flag: string): boolean {
  return process.argv.includes(flag);
}

function tidur(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Ambil satu halaman dari API v2 OFF (endpoint /country/xx.json sering
 * 503 oleh proteksi bot, sedangkan api/v2/search stabil). Coba ulang
 * sekali dengan jeda saat kena 503; return null saat gagal permanen —
 * kegagalan jaringan menghentikan run ini, bukan diam-diam lanjut.
 */
async function ambilHalamanOff(halaman: number): Promise<ProdukOff[] | null> {
  const url = `${OPENFOODFACTS_BASE_URL}/api/v2/search?countries_tags=indonesia&page=${halaman}&page_size=${OFF_SEED_PAGE_SIZE}&fields=${OFF_SEED_FIELDS}`;

  for (let percobaan = 1; percobaan <= PERCOBAAN_HALAMAN_MAKS; percobaan++) {
    try {
      const respons = await fetch(url, {
        headers: { "User-Agent": IDENTITAS_USER_AGENT },
      });
      if (respons.ok) {
        const isi = (await respons.json()) as { products?: ProdukOff[] };
        return isi.products ?? [];
      }
      console.error(
        `[seed] OFF merespons ${respons.status} di halaman ${halaman} (percobaan ${percobaan}/${PERCOBAAN_HALAMAN_MAKS})`
      );
    } catch (error) {
      console.error(
        `[seed] Gagal fetch OFF halaman ${halaman} (percobaan ${percobaan}/${PERCOBAAN_HALAMAN_MAKS}):`,
        error
      );
    }
    if (percobaan < PERCOBAAN_HALAMAN_MAKS) {
      console.log(`[seed] Jeda ${JEDA_COBA_ULANG_MS / 1000} detik sebelum coba ulang...`);
      await tidur(JEDA_COBA_ULANG_MS);
    }
  }
  return null;
}

function bacaProgres(): ProgresSeed | null {
  try {
    const isi = readFileSync(NAMA_FILE_PROGRES, "utf8");
    const terurai = JSON.parse(isi) as ProgresSeed;
    if (typeof terurai.halamanTerakhirDiproses !== "number") return null;
    return terurai;
  } catch {
    // File belum ada atau rusak — mulai dari awal, bukan crash.
    return null;
  }
}

function simpanProgres(halamanTerakhirDiproses: number): void {
  const progres: ProgresSeed = {
    halamanTerakhirDiproses,
    diperbaruiPada: new Date().toISOString(),
  };
  writeFileSync(NAMA_FILE_PROGRES, JSON.stringify(progres, null, 2));
}


function kutipCsv(nilai: string): string {
  return `"${nilai.replaceAll('"', '""')}"`;
}

async function tulisLaporanCsv(pathLaporan: string, baris: BarisLaporan[]): Promise<void> {
  const header = "gtin,nama_produk_off,merek_off,alasan,detail_kandidat";
  const isi =
    header +
    "\n" +
    baris
      .map((b) =>
        [
          kutipCsv(b.gtin),
          kutipCsv(b.namaProdukOff),
          kutipCsv(b.merekOff),
          b.alasan,
          kutipCsv(b.detailKandidat),
        ].join(",")
      )
      .join("\n");
  await Bun.write(pathLaporan, isi);
}

function tampilkanRingkasan(ringkasan: RingkasanSeed, pathLaporan: string, isDryRun: boolean): void {
  console.log("\n[seed] Ringkasan:");
  console.log(`  Produk OFF diproses : ${ringkasan.totalProdukOff}`);
  console.log(`  GTIN checksum-valid : ${ringkasan.gtinValid}`);
  console.log(`  Sudah ada di DB     : ${ringkasan.sudahAdaDiDb}`);
  console.log(`  Terlink halal       : ${ringkasan.terlinkHalal}`);
  console.log(`  Terlink bpom        : ${ringkasan.terlinkBpom}`);
  console.log(`  Tanpa kandidat      : ${ringkasan.tanpaKandidat}`);
  console.log(`  Kandidat ambigu     : ${ringkasan.kandidatAmbigu}`);
  console.log(`  Nama generik        : ${ringkasan.namaGenerik}`);
  console.log(`  Mode                : ${isDryRun ? "DRY-RUN (tidak menulis DB)" : "tulis DB"}`);
  console.log(`  Laporan kurasi      : ${pathLaporan}`);
}

async function prosesSatuProduk(
  produk: ProdukOff,
  ringkasan: RingkasanSeed,
  laporan: BarisLaporan[],
  isDryRun: boolean
): Promise<void> {
  ringkasan.totalProdukOff++;

  const kode = produk.code?.trim() ?? "";
  const parsed = parseGtin(kode);
  if (!parsed.isValid) {
    // Checksum invalid umum di data komunitas OFF — lewati saja.
    return;
  }
  ringkasan.gtinValid++;

  if ((await ambilMappingBarcode(parsed.gtinKanonik)).status === "found") {
    ringkasan.sudahAdaDiDb++;
    return;
  }

  const namaProdukOff = produk.product_name?.trim() ?? "";
  const merekOff = produk.brands?.trim() ?? "";
  const tokenSet = tokenUnik(`${namaProdukOff} ${merekOff}`);

  if (tokenSet.size < JUMLAH_TOKEN_SUMBER_MINIMAL_BARCODE) {
    // Nama generik/pendek ("Daging", "sosis") terbukti dari audit
    // menghasilkan false match — jangan di-auto-link, masuk kurasi.
    ringkasan.namaGenerik++;
    laporan.push({
      gtin: parsed.gtinKanonik,
      namaProdukOff,
      merekOff,
      alasan: "nama_terlalu_generik",
      detailKandidat: "-",
    });
    return;
  }

  const kandidat = cariKandidatLegalitasLokal(tokenSet);
  const { halal: kandidatHalal, bpom: kandidatBpom } = kandidat;

  // Link per tipe secara independen: bpom ambigu tidak membatalkan
  // link halal yang pasti, dan sebaliknya.
  const legalitas: KandidatLegalitasBarcode[] = [];
  if (kandidatHalal.length === 1 && kandidatHalal[0]) {
    legalitas.push({ tipe: "halal", nomor: kandidatHalal[0].nomor });
    ringkasan.terlinkHalal++;
  }
  if (kandidatBpom.length === 1 && kandidatBpom[0]) {
    legalitas.push({ tipe: "bpom", nomor: kandidatBpom[0].nomor });
    ringkasan.terlinkBpom++;
  }

  if (legalitas.length === 0) {
    const adaKandidat = kandidatHalal.length + kandidatBpom.length > 0;
    if (adaKandidat) {
      ringkasan.kandidatAmbigu++;
      laporan.push({
        gtin: parsed.gtinKanonik,
        namaProdukOff,
        merekOff,
        alasan: "kandidat_ambigu",
        detailKandidat:
          [...kandidatHalal, ...kandidatBpom]
            .map((k) => `${k.nomor} (${k.skor.toFixed(2)}) ${k.teksTarget}`)
            .join(" | ") || "-",
      });
    } else {
      ringkasan.tanpaKandidat++;
      laporan.push({
        gtin: parsed.gtinKanonik,
        namaProdukOff,
        merekOff,
        alasan: "tanpa_kandidat",
        detailKandidat: "-",
      });
    }
    return;
  }

  if (!isDryRun) {
    simpanMappingBarcode({
      gtin: parsed.gtinKanonik,
      namaProduk: namaProdukOff || null,
      merek: merekOff ? merekOff.split(",").map((m) => m.trim()).filter(Boolean) : [],
      sumberMapping: SUMBER_MAPPING_OFF_SEED,
      legalitas,
    });
    if (sampelAudit.length < MAKS_SAMPL_AUDIT) {
      const rincian = legalitas.map((l) => `${l.tipe}:${l.nomor}`).join(", ");
      sampelAudit.push(`${parsed.gtinKanonik} | ${namaProdukOff} -> ${rincian}`);
    }
  }
}

async function main(): Promise<void> {
  const maksHalaman = Number(bacaArgumenCli("--max-pages") ?? "5");
  const isDryRun = punyaFlag("--dry-run");
  const argumenHalamanMulai = bacaArgumenCli("--start-page");

  // Prioritas sumber halaman awal: CLI > file progres > halaman 1.
  const progres = bacaProgres();
  let halamanAwal = 1;
  let asalHalamanAwal = "mulai dari awal";
  if (argumenHalamanMulai) {
    halamanAwal = Number(argumenHalamanMulai);
    asalHalamanAwal = "dari --start-page";
  } else if (progres) {
    halamanAwal = progres.halamanTerakhirDiproses + 1;
    asalHalamanAwal = `resume (terakhir diproses halaman ${progres.halamanTerakhirDiproses})`;
  }

  // Laporan default diberi tanggal agar hasil run bertahap tidak
  // saling menimpa; --laporan tetap bisa dipakai untuk path khusus.
  const tanggalHariIni = new Date().toISOString().slice(0, 10);
  const pathLaporan =
    bacaArgumenCli("--laporan") ?? `laporan-kurasi-barcode-${tanggalHariIni}.csv`;

  console.log(
    `[seed] Seed barcode OFF: ${maksHalaman} halaman x ${OFF_SEED_PAGE_SIZE} produk, ` +
      `${asalHalamanAwal}, delay ${OFF_SEED_DELAY_MS}ms${isDryRun ? ", DRY-RUN" : ""}`
  );

  const ringkasan: RingkasanSeed = {
    totalProdukOff: 0,
    gtinValid: 0,
    sudahAdaDiDb: 0,
    terlinkHalal: 0,
    terlinkBpom: 0,
    tanpaKandidat: 0,
    kandidatAmbigu: 0,
    namaGenerik: 0,
  };
  const laporan: BarisLaporan[] = [];

  for (let i = 0; i < maksHalaman; i++) {
    const halaman = halamanAwal + i;
    const produkHalaman = await ambilHalamanOff(halaman);
    if (produkHalaman === null) {
      console.error("[seed] Berhenti karena gagal fetch halaman OFF — progres tersimpan, lanjutkan di run berikutnya");
      break;
    }
    if (produkHalaman.length === 0) {
      console.log(`[seed] Halaman ${halaman} kosong — data OFF habis`);
      break;
    }

    console.log(`[seed] Halaman ${halaman}: ${produkHalaman.length} produk`);
    for (const produk of produkHalaman) {
      await prosesSatuProduk(produk, ringkasan, laporan, isDryRun);
    }
    if (!isDryRun) {
      simpanProgres(halaman);
    }
    await tidur(OFF_SEED_DELAY_MS);
  }

  await tulisLaporanCsv(pathLaporan, laporan);
  tampilkanRingkasan(ringkasan, pathLaporan, isDryRun);

  if (sampelAudit.length > 0) {
    console.log(`\n[seed] Sampel link untuk audit (maks ${MAKS_SAMPL_AUDIT}):`);
    for (const sampel of sampelAudit) {
      console.log(`  ${sampel}`);
    }
  }

  const totalBarisMapping = db
    .select({ count: sql<number>`count(*)` })
    .from(barcodeProduk)
    .get();
  console.log(`[seed] Total baris barcode_produk di DB: ${totalBarisMapping?.count ?? 0}`);
}

await main();
