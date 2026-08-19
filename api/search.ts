import { Hono } from "hono";
import { like, or, desc } from "drizzle-orm";
import { db } from "../db/index.ts";
import { produkBpom, produkHalal } from "../db/schema.ts";

const BATAS_DEFAULT = 20;
const BATAS_MAKS = 50;

function escapeLikeWildcard(input: string): string {
  return input.replace(/[%_\\]/g, "\\$&");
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
  const hasil = db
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

  return c.json({
    query,
    total: hasil.length,
    limit,
    offset,
    data: hasil,
  });
});
