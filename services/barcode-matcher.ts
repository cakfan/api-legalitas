/**
 * Pencocokan GTIN -> kandidat nomor legalitas berbasis cache lokal.
 * Dipakai skrip seed barcode; dipisah dari skrip agar bisa diuji
 * tanpa menjalankan proses seed utuh.
 *
 * Prinsip: false positive lebih berbahaya daripada data kosong, maka
 * skor kecocokan harus mencapai AMBANG_SKOR_KECOCOKAN_BARCODE dan
 * keputusan auto-link (kandidat tunggal) diambil pemanggil.
 */
import { like, or } from "drizzle-orm";
import { db } from "../db/index.ts";
import { produkBpom, produkHalal } from "../db/schema.ts";
import {
  AMBANG_SKOR_KECOCOKAN_BARCODE,
  BATAS_KANDIDAT_QUERY_BARCODE,
} from "../constants/index.ts";

export type KandidatCocok = {
  nomor: string;
  teksTarget: string;
  skor: number;
};

export type HasilPencocokanLokal = {
  halal: KandidatCocok[];
  bpom: KandidatCocok[];
};

const JUMLAH_TOKEN_PENCARIAN = 3;

export function pecahToken(teks: string): string[] {
  return teks
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length >= 2);
}

export function tokenUnik(teksGabungan: string): Set<string> {
  return new Set(pecahToken(teksGabungan));
}

/** Koefisien overlap: porsi token sumber yang muncul di token target. */
export function hitungSkorKecocokan(
  tokenSumber: Set<string>,
  tokenTarget: Set<string>
): number {
  if (tokenSumber.size === 0 || tokenTarget.size === 0) return 0;
  let irisan = 0;
  for (const token of tokenSumber) {
    if (tokenTarget.has(token)) irisan++;
  }
  return irisan / tokenSumber.size;
}

/**
 * Pilih maksimal 3 token terpanjang untuk klausul LIKE — membatasi
 * jumlah OR agar query tetap cepat di SQLite.
 */
function tokenPencarian(tokenSet: Set<string>): string[] {
  return [...tokenSet]
    .sort((a, b) => b.length - a.length)
    .slice(0, JUMLAH_TOKEN_PENCARIAN);
}

function escapeLikeWildcard(input: string): string {
  return input.replace(/[%_\\]/g, "\\$&");
}

function cariKandidatHalal(tokenSet: Set<string>): KandidatCocok[] {
  const tokenLike = tokenPencarian(tokenSet);
  if (tokenLike.length === 0) return [];

  const kondisi = tokenLike.map((token) =>
    like(produkHalal.namaProduk, `%${escapeLikeWildcard(token)}%`)
  );
  const baris = db
    .select({
      nomorSertifikat: produkHalal.nomorSertifikat,
      namaProduk: produkHalal.namaProduk,
      namaPelakuUsaha: produkHalal.namaPelakuUsaha,
    })
    .from(produkHalal)
    .where(or(...kondisi))
    .limit(BATAS_KANDIDAT_QUERY_BARCODE)
    .all();

  const hasil: KandidatCocok[] = [];
  for (const barisProduk of baris) {
    const tokenTarget = tokenUnik(
      `${barisProduk.namaProduk} ${barisProduk.namaPelakuUsaha ?? ""}`
    );
    const skor = hitungSkorKecocokan(tokenSet, tokenTarget);
    if (skor >= AMBANG_SKOR_KECOCOKAN_BARCODE) {
      hasil.push({
        nomor: barisProduk.nomorSertifikat,
        teksTarget: barisProduk.namaProduk,
        skor,
      });
    }
  }
  return hasil;
}

function cariKandidatBpom(tokenSet: Set<string>): KandidatCocok[] {
  const tokenLike = tokenPencarian(tokenSet);
  if (tokenLike.length === 0) return [];

  const polaToken = tokenLike.map((token) => `%${escapeLikeWildcard(token)}%`);
  const baris = db
    .select({
      nomorRegistrasi: produkBpom.nomorRegistrasi,
      namaProduk: produkBpom.namaProduk,
      merek: produkBpom.merek,
      namaProdusen: produkBpom.namaProdusen,
    })
    .from(produkBpom)
    .where(
      or(
        ...polaToken.map((pola) => like(produkBpom.namaProduk, pola)),
        ...polaToken.map((pola) => like(produkBpom.merek, pola)),
        ...polaToken.map((pola) => like(produkBpom.namaProdusen, pola))
      )
    )
    .limit(BATAS_KANDIDAT_QUERY_BARCODE)
    .all();

  const hasil: KandidatCocok[] = [];
  for (const barisProduk of baris) {
    const tokenTarget = tokenUnik(
      `${barisProduk.namaProduk} ${barisProduk.merek ?? ""} ${
        barisProduk.namaProdusen ?? ""
      }`
    );
    const skor = hitungSkorKecocokan(tokenSet, tokenTarget);
    if (skor >= AMBANG_SKOR_KECOCOKAN_BARCODE) {
      hasil.push({
        nomor: barisProduk.nomorRegistrasi,
        teksTarget: barisProduk.namaProduk,
        skor,
      });
    }
  }
  return hasil;
}

export function cariKandidatLegalitasLokal(
  tokenSet: Set<string>
): HasilPencocokanLokal {
  return {
    halal: cariKandidatHalal(tokenSet),
    bpom: cariKandidatBpom(tokenSet),
  };
}
