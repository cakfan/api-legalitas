import { describe, it, expect } from "bun:test";
import { parseNomorHalal } from "../services/normalizer-halal.ts";

describe("parseNomorHalal", () => {
  it("validasi nomor sertifikat halal", () => {
    const hasil = parseNomorHalal("ID33110079958710826");
    expect(hasil.isValid).toBe(true);
    expect(hasil.nomorBersih).toBe("ID33110079958710826");
  });

  it("validasi nomor panjang", () => {
    const hasil = parseNomorHalal("ID0041001234567890");
    expect(hasil.isValid).toBe(true);
  });

  it("normalisasi huruf kecil", () => {
    const hasil = parseNomorHalal("id33110079958710826");
    expect(hasil.isValid).toBe(true);
    expect(hasil.nomorBersih).toBe("ID33110079958710826");
  });

  it("menghapus spasi", () => {
    const hasil = parseNomorHalal("ID 33110 07995 8710826");
    expect(hasil.isValid).toBe(true);
    expect(hasil.nomorBersih).toBe("ID33110079958710826");
  });

  it("tolak tanpa prefix ID", () => {
    const hasil = parseNomorHalal("33110079958710826");
    expect(hasil.isValid).toBe(false);
  });

  it("tolak format tidak valid", () => {
    const hasil = parseNomorHalal("INVALID");
    expect(hasil.isValid).toBe(false);
  });

  it("tolak nomor kosong", () => {
    const hasil = parseNomorHalal("");
    expect(hasil.isValid).toBe(false);
  });

  it("menyimpan nomor asli", () => {
    const hasil = parseNomorHalal("  ID33110079958710826  ");
    expect(hasil.nomorAsli).toBe("  ID33110079958710826  ");
  });
});
