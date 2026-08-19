import { db } from "../db/index.ts";
import { syncLog } from "../db/schema.ts";
import { ambilProdukBpom } from "./cache-bpom.ts";
import { ambilProdukHalal } from "./cache-halal.ts";
import { CACHE_MAX_AGE_HARI, RATE_LIMIT_DELAY_MS } from "../constants/index.ts";

const INTERVAL_MS = 60 * 60 * 1000;

function ambilNomorPerluSync(): { bpom: string[]; halal: string[] } {
  const batasWaktu = new Date(Date.now() - CACHE_MAX_AGE_HARI * 24 * 60 * 60 * 1000);

  const barisBpom = db
    .select({ nomor: syncLog.nomorRegistrasi })
    .from(syncLog)
    .where(
      `sumber = 'bpom' AND synced_at > ? AND status = 'success'`
    )
    .all();

  const barisHalal = db
    .select({ nomor: syncLog.nomorRegistrasi })
    .from(syncLog)
    .where(
      `sumber = 'halal' AND synced_at > ? AND status = 'success'`
    )
    .all();

  const nomorUnikBpom = [...new Set(barisBpom.map((b) => b.nomor))];
  const nomorUnikHalal = [...new Set(barisHalal.map((b) => b.nomor))];

  return { bpom: nomorUnikBpom, halal: nomorUnikHalal };
}

async function jalankanSync(): Promise<void> {
  console.log(`[sync] Mulai sinkronisasi berkala @ ${new Date().toISOString()}`);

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
