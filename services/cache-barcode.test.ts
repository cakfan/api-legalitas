import { describe, it, expect, afterAll } from "bun:test";
import {
  ambilMappingBarcode,
  simpanMappingBarcode,
  hapusMappingBarcode,
} from "./cache-barcode.ts";
import { SUMBER_MAPPING_OFF_SEED } from "../constants/index.ts";

// GTIN khusus untuk test (checksum valid) agar tidak bentrok dengan
// data seed asli di DB yang dipakai bersama.
const GTIN_TEST = "8991002101234";
const GTIN_TEST_LAIN = "47195127";

afterAll(() => {
  hapusMappingBarcode(GTIN_TEST);
  hapusMappingBarcode(GTIN_TEST_LAIN);
});

describe("simpanMappingBarcode + ambilMappingBarcode", () => {
  it("not_found untuk gtin yang belum ada", async () => {
    const hasil = await ambilMappingBarcode(GTIN_TEST);
    expect(hasil.status).toBe("not_found");
  });

  it("found dengan nama, merek, dan kandidat legalitas", async () => {
    simpanMappingBarcode({
      gtin: GTIN_TEST,
      namaProduk: "Produk Uji Coba",
      merek: ["MerekUji"],
      sumberMapping: SUMBER_MAPPING_OFF_SEED,
      legalitas: [
        { tipe: "halal", nomor: "ID00110000123456789" },
        { tipe: "bpom", nomor: "MD123456001025" },
      ],
    });

    const hasil = await ambilMappingBarcode(GTIN_TEST);
    expect(hasil.status).toBe("found");
    if (hasil.status !== "found") return;
    expect(hasil.data.gtin).toBe(GTIN_TEST);
    expect(hasil.data.namaProduk).toBe("Produk Uji Coba");
    expect(hasil.data.merek).toEqual(["MerekUji"]);
    expect(hasil.data.data).toHaveLength(2);
    expect(hasil.data.data[0]).toEqual({
      tipe: "halal",
      nomor: "ID00110000123456789",
    });
    expect(hasil.data.data[1]).toEqual({
      tipe: "bpom",
      nomor: "MD123456001025",
    });
  });

  it("idempotent saat dipanggil ulang untuk gtin yang sama", () => {
    // Upsert bersifat aditif: link lama dipertahankan, link sama tidak
    // terduplikasi berkat constraint UNIQUE(gtin, tipe, nomor).
    simpanMappingBarcode({
      gtin: GTIN_TEST,
      namaProduk: "Produk Uji Coba Revisi",
      merek: ["MerekUji"],
      sumberMapping: SUMBER_MAPPING_OFF_SEED,
      legalitas: [{ tipe: "halal", nomor: "ID00110000123456789" }],
    });
    simpanMappingBarcode({
      gtin: GTIN_TEST,
      namaProduk: "Produk Uji Coba Revisi",
      merek: ["MerekUji"],
      sumberMapping: SUMBER_MAPPING_OFF_SEED,
      legalitas: [{ tipe: "halal", nomor: "ID00110000123456789" }],
    });

    // async hanya untuk konsistensi tipe; operasi sinkron seperti cache-bpom
    return ambilMappingBarcode(GTIN_TEST).then((hasil) => {
      expect(hasil.status).toBe("found");
      if (hasil.status !== "found") return;
      // link halal tidak terduplikasi walau upsert berulang
      const kandidatHalal = hasil.data.data.filter((k) => k.tipe === "halal");
      expect(kandidatHalal).toHaveLength(1);
      expect(hasil.data.namaProduk).toBe("Produk Uji Coba Revisi");
    });
  });

  it("merek kosong/null aman dibaca kembali", async () => {
    simpanMappingBarcode({
      gtin: GTIN_TEST_LAIN,
      sumberMapping: SUMBER_MAPPING_OFF_SEED,
      legalitas: [{ tipe: "bpom", nomor: "NA18261001914" }],
    });

    const hasil = await ambilMappingBarcode(GTIN_TEST_LAIN);
    expect(hasil.status).toBe("found");
    if (hasil.status !== "found") return;
    expect(hasil.data.merek).toEqual([]);
    expect(hasil.data.namaProduk).toBeNull();
  });
});
