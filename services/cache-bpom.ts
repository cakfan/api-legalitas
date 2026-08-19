import { eq, sql, lt, and } from "drizzle-orm";
import { db } from "../db/index.ts";
import { produkBpom, syncLog } from "../db/schema.ts";
import { cariProdukBpom, type ProdukBpom } from "../scraper/bpom.ts";
import { CACHE_MAX_AGE_HARI, RATE_LIMIT_DELAY_MS, SYNC_LOG_MAX_AGE_HARI } from "../constants/index.ts";

type HasilCacheBpom =
  | { status: "found"; data: ProdukBpom; source: "cache" | "scraped" }
  | { status: "not_found" }
  | { status: "error"; message: string };

function adalahKadaluarsa(updatedAt: Date): boolean {
  const msSekarang = Date.now();
  const msUpdate = updatedAt.getTime();
  const msMaxUsia = CACHE_MAX_AGE_HARI * 24 * 60 * 60 * 1000;
  return msSekarang - msUpdate > msMaxUsia;
}

function konversiDbKeProduk(row: typeof produkBpom.$inferSelect): ProdukBpom {
  return {
    productId: row.productId,
    kelasId: row.kelasId,
    kategori: row.kategori,
    aplikasi: row.aplikasi,
    nomorRegistrasi: row.nomorRegistrasi,
    namaProduk: row.namaProduk,
    merek: row.merek,
    kemasan: row.kemasan,
    bentukSediaan: row.bentukSediaan,
    status: row.status,
    tanggalTerbit: row.tanggalTerbit,
    tanggalKadaluarsa: row.tanggalKadaluarsa,
    namaProdusen: row.namaProdusen,
    alamatProdusen: row.alamatProdusen,
    kabupatenProdusen: row.kabupatenProdusen,
    provinsiProdusen: row.provinsiProdusen,
    negaraProdusen: row.negaraProdusen,
    namaPendaftar: row.namaPendaftar,
    alamatPendaftar: row.alamatPendaftar,
    npwpPendaftar: row.npwpPendaftar,
    urlMasyarakat: row.urlMasyarakat,
    urlNakes: row.urlNakes,
    bahanAktif: row.bahanAktif,
  };
}

function simpanProduk(data: ProdukBpom): void {
  const now = new Date();
  db.insert(produkBpom)
    .values({
      productId: data.productId,
      kelasId: data.kelasId,
      kategori: data.kategori,
      aplikasi: data.aplikasi,
      nomorRegistrasi: data.nomorRegistrasi,
      namaProduk: data.namaProduk,
      merek: data.merek,
      kemasan: data.kemasan,
      bentukSediaan: data.bentukSediaan,
      status: data.status,
      tanggalTerbit: data.tanggalTerbit,
      tanggalKadaluarsa: data.tanggalKadaluarsa,
      namaProdusen: data.namaProdusen,
      alamatProdusen: data.alamatProdusen,
      kabupatenProdusen: data.kabupatenProdusen,
      provinsiProdusen: data.provinsiProdusen,
      negaraProdusen: data.negaraProdusen,
      namaPendaftar: data.namaPendaftar,
      alamatPendaftar: data.alamatPendaftar,
      npwpPendaftar: data.npwpPendaftar,
      urlMasyarakat: data.urlMasyarakat,
      urlNakes: data.urlNakes,
      bahanAktif: data.bahanAktif,
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: produkBpom.nomorRegistrasi,
      set: {
        productId: data.productId,
        kelasId: data.kelasId,
        kategori: data.kategori,
        aplikasi: data.aplikasi,
        namaProduk: data.namaProduk,
        merek: data.merek,
        kemasan: data.kemasan,
        bentukSediaan: data.bentukSediaan,
        status: data.status,
        tanggalTerbit: data.tanggalTerbit,
        tanggalKadaluarsa: data.tanggalKadaluarsa,
        namaProdusen: data.namaProdusen,
        alamatProdusen: data.alamatProdusen,
        kabupatenProdusen: data.kabupatenProdusen,
        provinsiProdusen: data.provinsiProdusen,
        negaraProdusen: data.negaraProdusen,
        namaPendaftar: data.namaPendaftar,
        alamatPendaftar: data.alamatPendaftar,
        npwpPendaftar: data.npwpPendaftar,
        urlMasyarakat: data.urlMasyarakat,
        urlNakes: data.urlNakes,
        bahanAktif: data.bahanAktif,
        updatedAt: now,
      },
    })
    .run();
}

function catatSync(
  nomor: string,
  status: "success" | "not_found" | "error",
  errorMessage?: string
): void {
  db.insert(syncLog)
    .values({
      sumber: "bpom",
      nomorRegistrasi: nomor,
      status,
      errorMessage: errorMessage ?? null,
      syncedAt: new Date(),
    })
    .run();
}

export async function ambilProdukBpom(
  nomorRegistrasi: string
): Promise<HasilCacheBpom> {
  const cacheHit = db
    .select()
    .from(produkBpom)
    .where(eq(produkBpom.nomorRegistrasi, nomorRegistrasi))
    .get();

  if (cacheHit && !adalahKadaluarsa(cacheHit.updatedAt)) {
    return { status: "found", data: konversiDbKeProduk(cacheHit), source: "cache" };
  }

  await new Promise((resolve) => setTimeout(resolve, RATE_LIMIT_DELAY_MS));
  const hasil = await cariProdukBpom(nomorRegistrasi);

  if (hasil.status === "not_found") {
    catatSync(nomorRegistrasi, "not_found");
    return { status: "not_found" };
  }

  if (hasil.status === "error") {
    catatSync(nomorRegistrasi, "error", hasil.message);
    if (cacheHit) {
      return { status: "found", data: konversiDbKeProduk(cacheHit), source: "cache" };
    }
    return { status: "error", message: hasil.message };
  }

  simpanProduk(hasil.data);
  catatSync(nomorRegistrasi, "success");
  return { status: "found", data: hasil.data, source: "scraped" };
}

export function bersihkanSyncLogLama(): void {
  const batasWaktu = new Date(Date.now() - SYNC_LOG_MAX_AGE_HARI * 24 * 60 * 60 * 1000);
  const sqlDelete = sql`DELETE FROM sync_log WHERE synced_at < ${batasWaktu}`;
  const hasil = db.run(sqlDelete);
  if (hasil.changes > 0) {
    console.log(`[sync] Bersihkan ${hasil.changes} sync_log lama`);
  }
}
