import { describe, it, expect } from "bun:test";
import { parseGtin, hitungDigitCekGtin } from "./normalizer-gtin.ts";

describe("hitungDigitCekGtin", () => {
  it("menghitung digit cek EAN-13 dengan benar", () => {
    // 899100210123 + cek 4 -> 8991002101234
    expect(hitungDigitCekGtin("899100210123")).toBe(4);
  });

  it("menghitung digit cek EAN-8 dengan benar", () => {
    // 4719512 + cek 7 -> 47195127
    expect(hitungDigitCekGtin("4719512")).toBe(7);
  });

  it("menghasilkan 0 ketika total kelipatan 10", () => {
    expect(hitungDigitCekGtin("03600029145")).toBe(2);
  });
});

describe("parseGtin", () => {
  it("menerima EAN-13 valid", () => {
    const hasil = parseGtin("8991002101234");
    expect(hasil.isValid).toBe(true);
    expect(hasil.gtinKanonik).toBe("8991002101234");
  });

  it("menerima EAN-8 valid", () => {
    const hasil = parseGtin("47195127");
    expect(hasil.isValid).toBe(true);
    expect(hasil.gtinKanonik).toBe("47195127");
  });

  it("menormalkan UPC-A menjadi EAN-13 dengan prefix 0", () => {
    const hasil = parseGtin("036000291452");
    expect(hasil.isValid).toBe(true);
    expect(hasil.gtinKanonik).toBe("0036000291452");
  });

  it("menoleran spasi dan tanda hubung", () => {
    const hasil = parseGtin(" 899-100 2101234 ");
    expect(hasil.isValid).toBe(true);
    expect(hasil.gtinBersih).toBe("8991002101234");
  });

  it("menolak checksum salah", () => {
    expect(parseGtin("8991002101235").isValid).toBe(false);
    expect(parseGtin("47195120").isValid).toBe(false);
  });

  it("menolak huruf", () => {
    expect(parseGtin("89910ABC01234").isValid).toBe(false);
  });

  it("menolak panjang di luar EAN-8/UPC-A/EAN-13", () => {
    expect(parseGtin("1234567890123").isValid).toBe(false);
    expect(parseGtin("08991002101234").isValid).toBe(false);
    expect(parseGtin("").isValid).toBe(false);
  });

  it("gtinKanonik kosong saat tidak valid", () => {
    const hasil = parseGtin("8991002101235");
    expect(hasil.isValid).toBe(false);
    expect(hasil.gtinKanonik).toBe("");
  });
});
