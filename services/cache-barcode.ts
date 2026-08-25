import { eq } from "drizzle-orm";
import { db } from "../db/index.ts";
import { barcodeLegalitas, barcodeProduk } from "../db/schema.ts";
import {
  TIPE_LEGALITAS_BPOM,
  TIPE_LEGALITAS_HALAL,
} from "../constants/index.ts";

export type TipeLegalitas = typeof TIPE_LEGALITAS_HALAL | typeof TIPE_LEGALITAS_BPOM;

export type KandidatLegalitasBarcode = {
  tipe: TipeLegalitas;
  nomor: string;
};

export type MasukanMappingBarcode = {
  gtin: string;
  namaProduk?: string | null;
  merek?: string[];
  sumberMapping: string;
  legalitas: KandidatLegalitasBarcode[];
};

export type HasilMappingBarcode = {
  gtin: string;
  namaProduk: string | null;
  merek: string[];
  data: KandidatLegalitasBarcode[];
};

export type HasilCacheBarcode =
  | { status: "found"; data: HasilMappingBarcode }
  | { status: "not_found" };

function parseMerekDariDb(merekDb: string | null): string[] {
  if (!merekDb) return [];
  try {
    const terurai: unknown = JSON.parse(merekDb);
    if (!Array.isArray(terurai)) return [];
    return terurai.filter((m): m is string => typeof m === "string");
  } catch {
    // Data rusak/corrupt tidak boleh membuat request gagal —
    // kembalikan kosong dan biarkan kolom lain tetap tampil.
    return [];
  }
}

export async function ambilMappingBarcode(
  gtinKanonik: string
): Promise<HasilCacheBarcode> {
  const produkRow = db
    .select()
    .from(barcodeProduk)
    .where(eq(barcodeProduk.gtin, gtinKanonik))
    .get();

  if (!produkRow) {
    return { status: "not_found" };
  }

  const legalitasRows = db
    .select()
    .from(barcodeLegalitas)
    .where(eq(barcodeLegalitas.gtin, gtinKanonik))
    .all();

  if (legalitasRows.length === 0) {
    // Produk dikenal tapi belum ada link legalitas — perlakukan sama
    // dengan belum terdata agar client tidak perlu menangani data [].
    return { status: "not_found" };
  }

  return {
    status: "found",
    data: {
      gtin: produkRow.gtin,
      namaProduk: produkRow.namaProduk ?? null,
      merek: parseMerekDariDb(produkRow.merek),
      data: legalitasRows.map((row) => ({
        tipe: row.tipe as TipeLegalitas,
        nomor: row.nomor,
      })),
    },
  };
}

/**
 * Upsert baris mapping + link legalitas. Aman dipanggil berulang untuk
 * GTIN yang sama (dipakai skrip seed yang bisa di-resume).
 */
export function simpanMappingBarcode(masukan: MasukanMappingBarcode): void {
  const now = new Date();

  db.insert(barcodeProduk)
    .values({
      gtin: masukan.gtin,
      namaProduk: masukan.namaProduk ?? null,
      merek: masukan.merek ? JSON.stringify(masukan.merek) : null,
      sumberMapping: masukan.sumberMapping,
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: barcodeProduk.gtin,
      set: {
        namaProduk: masukan.namaProduk ?? null,
        merek: masukan.merek ? JSON.stringify(masukan.merek) : null,
        sumberMapping: masukan.sumberMapping,
        updatedAt: now,
      },
    })
    .run();

  for (const kandidat of masukan.legalitas) {
    db.insert(barcodeLegalitas)
      .values({
        gtin: masukan.gtin,
        tipe: kandidat.tipe,
        nomor: kandidat.nomor,
        createdAt: now,
      })
      .onConflictDoNothing()
      .run();
  }
}

export function hapusMappingBarcode(gtinKanonik: string): void {
  db.delete(barcodeLegalitas).where(eq(barcodeLegalitas.gtin, gtinKanonik)).run();
  db.delete(barcodeProduk).where(eq(barcodeProduk.gtin, gtinKanonik)).run();
}
