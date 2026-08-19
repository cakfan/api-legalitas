import { Hono } from "hono";
import { parseNomorHalal } from "../services/normalizer-halal.ts";
import { ambilProdukHalal } from "../services/cache-halal.ts";

const BATAS_BULK = 20;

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

halalRoute.post("/bulk", async (c) => {
  let body: { nomor?: string[] };
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Body harus JSON valid" }, 400);
  }

  if (!body.nomor || !Array.isArray(body.nomor) || body.nomor.length === 0) {
    return c.json({ error: "Field 'nomor' harus berisi array nomor sertifikat halal" }, 400);
  }

  if (body.nomor.length > BATAS_BULK) {
    return c.json({ error: `Maksimal ${BATAS_BULK} nomor per permintaan` }, 400);
  }

  const hasil: Array<Record<string, unknown>> = [];
  for (const nomor of body.nomor) {
    const parsed = parseNomorHalal(nomor);
    if (!parsed.isValid) {
      hasil.push({ nomor, error: "Format tidak valid" });
      continue;
    }
    const result = await ambilProdukHalal(parsed.nomorBersih);
    if (result.status === "found") {
      hasil.push({ nomor: parsed.nomorBersih, source: result.source, totalItems: result.totalItems, data: result.data });
    } else if (result.status === "not_found") {
      hasil.push({ nomor: parsed.nomorBersih, error: "Tidak ditemukan" });
    } else {
      hasil.push({ nomor: parsed.nomorBersih, error: result.message });
    }
  }

  return c.json({
    sumber: "https://bpjph.halal.go.id",
    total: hasil.length,
    ditemukan: hasil.filter((h) => "data" in h).length,
    data: hasil,
  });
});
