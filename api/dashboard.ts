import { Hono } from "hono";
import { db } from "../db/index.ts";
import {
  barcodeProduk,
  produkBpom,
  produkHalal,
  syncLog,
  webhooks,
} from "../db/schema.ts";
import { eq, sql } from "drizzle-orm";
import { API_KEY_DASHBOARD, API_KEY_HEADER } from "../constants/index.ts";

export const dashboardRoute = new Hono();

dashboardRoute.use("/*", async (c, next) => {
  if (!API_KEY_DASHBOARD) return next();
  const key = c.req.header(API_KEY_HEADER);
  if (key !== API_KEY_DASHBOARD) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  return next();
});

dashboardRoute.get("/", async (c) => {
  const [
    totalBpom,
    totalHalal,
    totalBarcode,
    totalWebhooks,
    syncBerhasil,
    syncGagal,
    produkAkanKadaluarsa,
  ] = await Promise.all([
    db.select({ count: sql<number>`count(*)` }).from(produkBpom).get(),
    db.select({ count: sql<number>`count(*)` }).from(produkHalal).get(),
    db.select({ count: sql<number>`count(*)` }).from(barcodeProduk).get(),
    db.select({ count: sql<number>`count(*)` }).from(webhooks).get(),
    db.select({ count: sql<number>`count(*)` }).from(syncLog).where(eq(syncLog.status, "success")).get(),
    db.select({ count: sql<number>`count(*)` }).from(syncLog).where(eq(syncLog.status, "error")).get(),
    db.select({ count: sql<number>`count(*)` })
      .from(produkBpom)
      .where(sql`product_expired IS NOT NULL AND product_expired != '' AND date(product_expired) > date('now') AND date(product_expired) <= date('now', '+30 days')`)
      .get(),
  ]);

  const syncTerakhir = db
    .select()
    .from(syncLog)
    .orderBy(sql`synced_at DESC`)
    .limit(5)
    .all();

  return c.json({
    ringkasan: {
      produkBpom: totalBpom?.count ?? 0,
      produkHalal: totalHalal?.count ?? 0,
      barcodeTerpetakan: totalBarcode?.count ?? 0,
      webhooksAktif: totalWebhooks?.count ?? 0,
    },
    sync: {
      berhasil: syncBerhasil?.count ?? 0,
      gagal: syncGagal?.count ?? 0,
      riwayat: syncTerakhir.map((s) => ({
        sumber: s.sumber,
        nomor: s.nomorRegistrasi,
        status: s.status,
        waktu: s.syncedAt.toISOString(),
      })),
    },
    peringatan: {
      produkAkanKadaluarsa30Hari: produkAkanKadaluarsa?.count ?? 0,
    },
  });
});
