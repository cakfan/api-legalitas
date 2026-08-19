import { eq, sql, and, gt } from "drizzle-orm";
import { db } from "../db/index.ts";
import { syncLog, webhooks, produkBpom } from "../db/schema.ts";
import { ambilProdukBpom } from "./cache-bpom.ts";
import { ambilProdukHalal } from "./cache-halal.ts";
import { bersihkanSyncLogLama } from "./cache-bpom.ts";
import { CACHE_MAX_AGE_HARI, RATE_LIMIT_DELAY_MS } from "../constants/index.ts";

const INTERVAL_MS = 60 * 60 * 1000;

function ambilNomorPerluSync(): { bpom: string[]; halal: string[] } {
  const batasWaktu = new Date(Date.now() - CACHE_MAX_AGE_HARI * 24 * 60 * 60 * 1000);

  const barisBpom = db
    .select({ nomor: syncLog.nomorRegistrasi })
    .from(syncLog)
    .where(and(eq(syncLog.sumber, "bpom"), gt(syncLog.syncedAt, batasWaktu), eq(syncLog.status, "success")))
    .all();

  const barisHalal = db
    .select({ nomor: syncLog.nomorRegistrasi })
    .from(syncLog)
    .where(and(eq(syncLog.sumber, "halal"), gt(syncLog.syncedAt, batasWaktu), eq(syncLog.status, "success")))
    .all();

  const nomorUnikBpom = [...new Set(barisBpom.map((b) => b.nomor))];
  const nomorUnikHalal = [...new Set(barisHalal.map((b) => b.nomor))];

  return { bpom: nomorUnikBpom, halal: nomorUnikHalal };
}

async function kirimWebhook(url: string, payload: object): Promise<boolean> {
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(10_000),
    });
    return res.ok;
  } catch (err) {
    console.error(`[webhook] Gagal kirim ke ${url}:`, err);
    return false;
  }
}

async function cekKadaluarsaDanKirimWebhook(): Promise<void> {
  const daftarWebhook = db
    .select()
    .from(webhooks)
    .where(and(eq(webhooks.event, "expiry_warning"), eq(webhooks.aktif, true)))
    .all();

  if (daftarWebhook.length === 0) return;

  for (const wh of daftarWebhook) {
    const hari = wh.hariSebelumKadaluarsa ?? 30;
    const produkSegeraKadaluarsa = db
      .select({
        nomorRegistrasi: produkBpom.nomorRegistrasi,
        namaProduk: produkBpom.namaProduk,
        tanggalKadaluarsa: produkBpom.tanggalKadaluarsa,
      })
      .from(produkBpom)
      .where(sql`product_expired IS NOT NULL AND product_expired != '' AND date(product_expired) > date('now') AND date(product_expired) <= date('now', '+' || ${hari} || ' days')`)
      .all();

    if (produkSegeraKadaluarsa.length === 0) continue;

    const payload = {
      event: "expiry_warning",
      message: `${produkSegeraKadaluarsa.length} produk akan kadaluarsa dalam ${hari} hari`,
      produk: produkSegeraKadaluarsa,
      timestamp: new Date().toISOString(),
    };
    await kirimWebhook(wh.url, payload);
  }
}

async function jalankanSync(): Promise<void> {
  console.log(`[sync] Mulai sinkronisasi berkala @ ${new Date().toISOString()}`);

  bersihkanSyncLogLama();

  const { bpom, halal } = ambilNomorPerluSync();
  console.log(`[sync] BPOM: ${bpom.length} nomor, Halal: ${halal.length} nomor`);

  for (const nomor of bpom) {
    await ambilProdukBpom(nomor);
    await new Promise((r) => setTimeout(r, RATE_LIMIT_DELAY_MS));
  }

  for (const nomor of halal) {
    await ambilProdukHalal(nomor);
    await new Promise((r) => setTimeout(r, RATE_LIMIT_DELAY_MS));
  }

  await cekKadaluarsaDanKirimWebhook();

  console.log(`[sync] Sinkronisasi selesai @ ${new Date().toISOString()}`);
}

let timerSync: ReturnType<typeof setInterval> | null = null;

export function mulaiCronSync(): void {
  if (timerSync) return;
  console.log(`[sync] Cron dimulai (interval ${INTERVAL_MS / 1000}s)`);
  timerSync = setInterval(jalankanSync, INTERVAL_MS);
}

export function hentikanCronSync(): void {
  if (timerSync) {
    clearInterval(timerSync);
    timerSync = null;
    console.log("[sync] Cron dihentikan");
  }
}
