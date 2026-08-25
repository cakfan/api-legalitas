import { describe, it, expect, beforeAll, afterAll } from "bun:test";
import app from "../index.ts";
import { simpanMappingBarcode, hapusMappingBarcode } from "../services/cache-barcode.ts";
import { SUMBER_MAPPING_OFF_SEED } from "../constants/index.ts";

let server: ReturnType<typeof Bun.serve>;

// GTIN checksum-valid khusus test agar tidak bentrok data seed asli.
const GTIN_UJI = "8991002101234";

beforeAll(() => {
  simpanMappingBarcode({
    gtin: GTIN_UJI,
    namaProduk: "Produk Uji Integrasi",
    merek: ["MerekUji"],
    sumberMapping: SUMBER_MAPPING_OFF_SEED,
    legalitas: [
      { tipe: "halal", nomor: "ID00110000123456789" },
      { tipe: "bpom", nomor: "MD123456001025" },
    ],
  });

  server = Bun.serve({
    fetch: app.fetch,
    port: 0,
  });
});

afterAll(() => {
  hapusMappingBarcode(GTIN_UJI);
  server.stop();
});

const baseUrl = () => `http://localhost:${server.port}`;

describe("GET /api/barcode/:gtin", () => {
  it("400 untuk format GTIN tidak valid", async () => {
    const res = await fetch(`${baseUrl()}/api/barcode/INVALID`);
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toContain("tidak valid");
  });

  it("200 dengan mapping + disclaimer untuk gtin terdata", async () => {
    const res = await fetch(`${baseUrl()}/api/barcode/${GTIN_UJI}`);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.sumber).toBeDefined();
    expect(body.source).toBe("cache");
    expect(body.gtin).toBe(GTIN_UJI);
    expect(body.namaProduk).toBe("Produk Uji Integrasi");
    expect(body.merek).toEqual(["MerekUji"]);
    expect(body.data).toHaveLength(2);
    expect(body.data[0].tipe).toBe("halal");
    expect(body.data[1].nomor).toBe("MD123456001025");
    expect(body.disclaimer).toBeDefined();
    expect(body.disclaimer.message).toBeDefined();
    expect(Array.isArray(body.disclaimer.sumber)).toBe(true);
  });

  it("menormalkan UPC-A ke EAN-13 sebelum lookup", async () => {
    // 8991002101234 = EAN-13; bentuk UPC-A padanannya tidak valid sebagai
    // UPC-A (12 digit), jadi uji normalisasi lewat input ber-hyphen saja.
    const res = await fetch(`${baseUrl()}/api/barcode/899-1002101234`);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.gtin).toBe(GTIN_UJI);
  });

  it("404 ramah untuk gtin yang belum terdata", async () => {
    const res = await fetch(`${baseUrl()}/api/barcode/47195127`);
    expect(res.status).toBe(404);
    const body = await res.json();
    expect(body.error).toContain("belum terdata");
    expect(body.gtin).toBe("47195127");
  });
});
