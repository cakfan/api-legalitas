import { Hono } from "hono";
import { parseGtin } from "../services/normalizer-gtin.ts";
import { ambilMappingBarcode } from "../services/cache-barcode.ts";

// Endpoint ini hanya membaca tabel mapping lokal (tanpa panggilan ke
// situs eksternal) sehingga source selalu "cache". Pengisian data
// dilakukan lewat skrip seed / kurasi manual, bukan saat request.
export const barcodeRoute = new Hono();

barcodeRoute.get("/:gtin", async (c) => {
  const inputGtin = c.req.param("gtin");
  const parsed = parseGtin(inputGtin);

  if (!parsed.isValid) {
    return c.json(
      {
        error: "Format GTIN tidak valid",
        contoh: "8991002101234 (EAN-13), 036000291452 (UPC-A), 47195127 (EAN-8)",
      },
      400
    );
  }

  const hasil = await ambilMappingBarcode(parsed.gtinKanonik);

  if (hasil.status === "not_found") {
    return c.json(
      {
        error: "Barcode belum terdata",
        gtin: parsed.gtinKanonik,
        sumber: "https://api-legalitas.fly.dev/",
      },
      404
    );
  }

  return c.json({
    sumber: "https://api-legalitas.fly.dev/",
    source: "cache",
    gtin: hasil.data.gtin,
    namaProduk: hasil.data.namaProduk,
    merek: hasil.data.merek,
    data: hasil.data.data,
  });
});
