import { Hono } from "hono";
import { db } from "../db/index.ts";
import { produkBpom, produkHalal, syncLog, webhooks } from "../db/schema.ts";
import { eq, sql } from "drizzle-orm";

export const dashboardRoute = new Hono();

dashboardRoute.get("/", async (c) => {
  const totalBpom = db.select({ count: sql<number>`count(*)` }).from(produkBpom).get()?.count ?? 0;
  const totalHalal = db.select({ count: sql<number>`count(*)` }).from(produkHalal).get()?.count ?? 0;
  const totalWebhooks = db.select({ count: sql<number>`count(*)` }).from(webhooks).get()?.count ?? 0;

  const syncTerakhir = db
    .select()
    .from(syncLog)
    .orderBy(sql`synced_at DESC`)
    .limit(5)
    .all();

  const syncBerhasil = db
    .select({ count: sql<number>`count(*)` })
    .from(syncLog)
    .where(eq(syncLog.status, "success"))
    .get()?.count ?? 0;

  const syncGagal = db
    .select({ count: sql<number>`count(*)` })
    .from(syncLog)
    .where(eq(syncLog.status, "error"))
    .get()?.count ?? 0;

  const produkAkanKadaluarsa = db
    .select({ count: sql<number>`count(*)` })
    .from(produkBpom)
    .where(sql`product_expired IS NOT NULL AND product_expired != '' AND date(product_expired) > date('now') AND date(product_expired) <= date('now', '+30 days')`)
    .get()?.count ?? 0;

  return c.json({
    ringkasan: {
      produkBpom: totalBpom,
      produkHalal: totalHalal,
      webhooksAktif: totalWebhooks,
    },
    sync: {
      berhasil: syncBerhasil,
      gagal: syncGagal,
      riwayat: syncTerakhir.map((s) => ({
        sumber: s.sumber,
        nomor: s.nomorRegistrasi,
        status: s.status,
        waktu: s.syncedAt.toISOString(),
      })),
    },
    peringatan: {
      produkAkanKadaluarsa30Hari: produkAkanKadaluarsa,
    },
    server: {
      uptime: Math.floor(process.uptime()),
      memoryMB: Math.round(process.memoryUsage().heapUsed / 1024 / 1024),
    },
  });
});
