import { eq } from "drizzle-orm";
import { db } from "../db/index.ts";
import { produkHalal, syncLog } from "../db/schema.ts";
import { cariProdukHalal, type ProdukHalal } from "../scraper/halal.ts";
import { CACHE_MAX_AGE_HARI, RATE_LIMIT_DELAY_MS } from "../constants/index.ts";

type HasilCacheHalal =
  | { status: "found"; data: ProdukHalal[]; totalItems: number; source: "cache" | "scraped" }
  | { status: "not_found" }
  | { status: "error"; message: string };

function adalahKadaluarsa(updatedAt: Date): boolean {
  const msSekarang = Date.now();
  const msUpdate = updatedAt.getTime();
  const msMaxUsia = CACHE_MAX_AGE_HARI * 24 * 60 * 60 * 1000;
  return msSekarang - msUpdate > msMaxUsia;
}

function simpanProduk(items: ProdukHalal[]): void {
  const now = new Date();
  for (const item of items) {
    db.insert(produkHalal)
      .values({
        id: item.id,
        namaProduk: item.namaProduk,
        foto: item.foto,
        namaPelakuUsaha: item.namaPelakuUsaha,
        nib: item.nib,
        jenisLayanan: item.jenisLayanan,
        jenisProduk: item.jenisProduk,
        nomorSertifikat: item.nomorSertifikat,
        tanggalTerbitSertifikat: item.tanggalTerbitSertifikat,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: produkHalal.nomorSertifikat,
        set: {
          namaProduk: item.namaProduk,
          foto: item.foto,
          namaPelakuUsaha: item.namaPelakuUsaha,
          nib: item.nib,
          jenisLayanan: item.jenisLayanan,
          jenisProduk: item.jenisProduk,
          tanggalTerbitSertifikat: item.tanggalTerbitSertifikat,
          updatedAt: now,
        },
      })
      .run();
  }
}

function catatSync(
  nomor: string,
  status: "success" | "not_found" | "error",
  errorMessage?: string
): void {
  db.insert(syncLog)
    .values({
      sumber: "halal",
      nomorRegistrasi: nomor,
      status,
      errorMessage: errorMessage ?? null,
      syncedAt: new Date(),
    })
    .run();
}

export async function ambilProdukHalal(
  nomorSertifikat: string
): Promise<HasilCacheHalal> {
  const cacheHits = db
    .select()
    .from(produkHalal)
    .where(eq(produkHalal.nomorSertifikat, nomorSertifikat))
    .all();

  if (cacheHits.length > 0 && !adalahKadaluarsa(cacheHits[0].updatedAt)) {
    const data: ProdukHalal[] = cacheHits.map((row) => ({
      id: row.id,
      namaProduk: row.namaProduk,
      foto: row.foto,
      namaPelakuUsaha: row.namaPelakuUsaha,
      nib: row.nib,
      jenisLayanan: row.jenisLayanan,
      jenisProduk: row.jenisProduk,
      nomorSertifikat: row.nomorSertifikat,
      tanggalTerbitSertifikat: row.tanggalTerbitSertifikat,
    }));
    return { status: "found", data, totalItems: data.length, source: "cache" };
  }

  await new Promise((resolve) => setTimeout(resolve, RATE_LIMIT_DELAY_MS));
  const hasil = await cariProdukHalal(nomorSertifikat);

  if (hasil.status === "not_found") {
    catatSync(nomorSertifikat, "not_found");
    return { status: "not_found" };
  }

  if (hasil.status === "error") {
    catatSync(nomorSertifikat, "error", hasil.message);
    if (cacheHits.length > 0) {
      const data: ProdukHalal[] = cacheHits.map((row) => ({
        id: row.id,
        namaProduk: row.namaProduk,
        foto: row.foto,
        namaPelakuUsaha: row.namaPelakuUsaha,
        nib: row.nib,
        jenisLayanan: row.jenisLayanan,
        jenisProduk: row.jenisProduk,
        nomorSertifikat: row.nomorSertifikat,
        tanggalTerbitSertifikat: row.tanggalTerbitSertifikat,
      }));
      return { status: "found", data, totalItems: data.length, source: "cache" };
    }
    return { status: "error", message: hasil.message };
  }

  simpanProduk(hasil.data);
  catatSync(nomorSertifikat, "success");
  return { status: "found", data: hasil.data, totalItems: hasil.totalItems, source: "scraped" };
}
