import { Hono } from "hono";
import { parseNomorHalal } from "../services/normalizer-halal.ts";
import { ambilProdukHalal } from "../services/cache-halal.ts";

export const halalRoute = new Hono();

halalRoute.get("/:nomor", async (c) => {
  const nomorInput = c.req.param("nomor");
  const parsed = parseNomorHalal(nomorInput);

  if (!parsed.isValid) {
    return c.json(
      {
        error: "Format nomor sertifikat halal tidak valid",
        contoh: "ID33110079958710826",
      },
      400
    );
  }

  const hasil = await ambilProdukHalal(parsed.nomorBersih);

  if (hasil.status === "not_found") {
    return c.json(
      {
        error: "Produk tidak ditemukan",
        nomor: parsed.nomorBersih,
        sumber: "https://bpjph.halal.go.id",
      },
      404
    );
  }

  if (hasil.status === "error") {
    return c.json({ error: "Gagal mengakses data BPJPH", detail: hasil.message }, 502);
  }

  return c.json({
    sumber: "https://bpjph.halal.go.id",
    source: hasil.source,
    totalItems: hasil.totalItems,
    data: hasil.data,
  });
});
