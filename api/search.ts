import { Hono } from "hono";
import { like, or, desc } from "drizzle-orm";
import { db } from "../db/index.ts";
import { produkBpom, produkHalal } from "../db/schema.ts";

const BATAS_DEFAULT = 20;
const BATAS_MAKS = 50;

export const searchRoute = new Hono();

searchRoute.get("/bpom", async (c) => {
  const query = c.req.query("q")?.trim();
  const limit = Math.min(parseInt(c.req.query("limit") ?? String(BATAS_DEFAULT)), BATAS_MAKS);

  if (!query || query.length < 2) {
    return c.json({ error: "Query minimal 2 karakter", contoh: "/api/search/bpom?q=paracetamol" }, 400);
  }

  const pola = `%${query}%`;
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
    .all();

  return c.json({
    query,
    total: hasil.length,
    data: hasil,
  });
});

searchRoute.get("/halal", async (c) => {
  const query = c.req.query("q")?.trim();
  const limit = Math.min(parseInt(c.req.query("limit") ?? String(BATAS_DEFAULT)), BATAS_MAKS);

  if (!query || query.length < 2) {
    return c.json({ error: "Query minimal 2 karakter", contoh: "/api/search/halal?q=kerupuk" }, 400);
  }

  const pola = `%${query}%`;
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
    .all();

  return c.json({
    query,
    total: hasil.length,
    data: hasil,
  });
});
