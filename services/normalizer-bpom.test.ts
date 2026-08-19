import { describe, it, expect } from "bun:test";
import { parseNomorBpom } from "../services/normalizer-bpom.ts";

describe("parseNomorBpom", () => {
  it("validasi nomor NA (Kosmetik)", () => {
    const hasil = parseNomorBpom("NA18261001914");
    expect(hasil.isValid).toBe(true);
    expect(hasil.prefiks).toBe("NA");
    expect(hasil.nomorBersih).toBe("NA18261001914");
  });

  it("validasi nomor MD (Obat)", () => {
    const hasil = parseNomorBpom("MD182610001914");
    expect(hasil.isValid).toBe(true);
    expect(hasil.prefiks).toBe("MD");
  });

  it("validasi nomor ML (Obat Tradisional)", () => {
    const hasil = parseNomorBpom("ML202610001914");
    expect(hasil.isValid).toBe(true);
    expect(hasil.prefiks).toBe("ML");
  });

  it("validasi nomor NIE (Obat Keras)", () => {
    const hasil = parseNomorBpom("NIE182610001914");
    expect(hasil.isValid).toBe(true);
    expect(hasil.prefiks).toBe("NIE");
  });

  it("normalisasi huruf kecil", () => {
    const hasil = parseNomorBpom("na18261001914");
    expect(hasil.isValid).toBe(true);
    expect(hasil.nomorBersih).toBe("NA18261001914");
  });

  it("menghapus spasi dan strip", () => {
    const hasil = parseNomorBpom("NA 1826-1001-914");
    expect(hasil.isValid).toBe(true);
    expect(hasil.nomorBersih).toBe("NA18261001914");
  });

  it("tolak format tidak valid", () => {
    const hasil = parseNomorBpom("INVALID");
    expect(hasil.isValid).toBe(false);
  });

  it("tolak nomor kosong", () => {
    const hasil = parseNomorBpom("");
    expect(hasil.isValid).toBe(false);
  });

  it("menyimpan nomor asli", () => {
    const hasil = parseNomorBpom("  na18261001914  ");
    expect(hasil.nomorAsli).toBe("  na18261001914  ");
  });
});
