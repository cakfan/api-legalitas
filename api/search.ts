import { Hono } from "hono";
import { like, or, desc } from "drizzle-orm";
import { db } from "../db/index.ts";
import { produkBpom, produkHalal } from "../db/schema.ts";
import { cariProdukHalalLive, type ProdukHalal } from "../scraper/halal.ts";

const BATAS_DEFAULT = 20;
const BATAS_MAKS = 50;

function escapeLikeWildcard(input: string): string {
  return input.replace(/[%_\\]/g, "\\$&");
}

function simpanHasilLiveSearch(items: ProdukHalal[]): void {
  const now = new Date();
  for (const item of items) {
    if (!item.nomorSertifikat) continue;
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

export const searchRoute = new Hono();

searchRoute.get("/bpom", async (c) => {
  const query = c.req.query("q")?.trim();
  const limitRaw = parseInt(c.req.query("limit") ?? "", 10);
  const offsetRaw = parseInt(c.req.query("offset") ?? "", 10);
  const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(limitRaw, 1), BATAS_MAKS) : BATAS_DEFAULT;
  const offset = Number.isFinite(offsetRaw) ? Math.max(offsetRaw, 0) : 0;

  if (!query || query.length < 2) {
    return c.json({ error: "Query minimal 2 karakter", contoh: "/api/search/bpom?q=paracetamol" }, 400);
  }

  const pola = `%${escapeLikeWildcard(query)}%`;
  const hasil = db
    .select({
      nomorRegistrasi: produkBpom.nomorRegistrasi,
      namaProduk: produkBpom.namaProduk,
      merek: produkBpom.merek,
      kategori: produkBpom.kategori,
      kemasan: produkBpom.kemasan,
      status: produkBpom.status,
      namaProdusen: produkBpom.namaProdusen,
    })
    .from(produkBpom)
    .where(or(like(produkBpom.namaProduk, pola), like(produkBpom.merek, pola), like(produkBpom.namaProdusen, pola)))
    .orderBy(desc(produkBpom.updatedAt))
    .limit(limit)
    .offset(offset)
    .all();

  return c.json({
    query,
    source: "cache",
    total: hasil.length,
    limit,
    offset,
    data: hasil,
  });
});

searchRoute.get("/halal", async (c) => {
  const query = c.req.query("q")?.trim();
  const limitRaw = parseInt(c.req.query("limit") ?? "", 10);
  const offsetRaw = parseInt(c.req.query("offset") ?? "", 10);
  const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(limitRaw, 1), BATAS_MAKS) : BATAS_DEFAULT;
  const offset = Number.isFinite(offsetRaw) ? Math.max(offsetRaw, 0) : 0;

  if (!query || query.length < 2) {
    return c.json({ error: "Query minimal 2 karakter", contoh: "/api/search/halal?q=kerupuk" }, 400);
  }

  const pola = `%${escapeLikeWildcard(query)}%`;
  const hasilCache = db
    .select({
      nomorSertifikat: produkHalal.nomorSertifikat,
      namaProduk: produkHalal.namaProduk,
      namaPelakuUsaha: produkHalal.namaPelakuUsaha,
      jenisProduk: produkHalal.jenisProduk,
      tanggalTerbitSertifikat: produkHalal.tanggalTerbitSertifikat,
    })
    .from(produkHalal)
    .where(or(like(produkHalal.namaProduk, pola), like(produkHalal.namaPelakuUsaha, pola)))
    .orderBy(desc(produkHalal.updatedAt))
    .limit(limit)
    .offset(offset)
    .all();

  if (hasilCache.length > 0) {
    return c.json({
      query,
      source: "cache",
      total: hasilCache.length,
      limit,
      offset,
      data: hasilCache,
    });
  }

  const liveResult = await cariProdukHalalLive(query);

  if (liveResult.status === "error") {
    return c.json({
      query,
      source: "live",
      total: 0,
      limit,
      offset,
      data: [],
      warning: `Live search gagal: ${liveResult.message}`,
    });
  }

  if (liveResult.status === "not_found" || liveResult.data.length === 0) {
    return c.json({
      query,
      source: "live",
      total: 0,
      limit,
      offset,
      data: [],
    });
  }

  const dipotong = liveResult.data.slice(offset, offset + limit);

  simpanHasilLiveSearch(liveResult.data);

  return c.json({
    query,
    source: "live",
    total: dipotong.length,
    totalTersedia: liveResult.totalItems,
    limit,
    offset,
    data: dipotong.map((item) => ({
      nomorSertifikat: item.nomorSertifikat,
      namaProduk: item.namaProduk,
      namaPelakuUsaha: item.namaPelakuUsaha,
      jenisProduk: item.jenisProduk,
      tanggalTerbitSertifikat: item.tanggalTerbitSertifikat,
    })),
  });
});
