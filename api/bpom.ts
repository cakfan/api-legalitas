import { Hono } from "hono";
import { parseNomorBpom } from "../services/normalizer-bpom.ts";
import { ambilProdukBpom } from "../services/cache-bpom.ts";

const BATAS_BULK = 20;

export const bpomRoute = new Hono();

bpomRoute.get("/:nomor", async (c) => {
  const nomorInput = c.req.param("nomor");
  const parsed = parseNomorBpom(nomorInput);

  if (!parsed.isValid) {
    return c.json(
      {
        error: "Format nomor BPOM tidak valid",
        contoh: "MD182610001914, NA18260110032, ML202610001914",
      },
      400
    );
  }

  const hasil = await ambilProdukBpom(parsed.nomorBersih);

  if (hasil.status === "not_found") {
    return c.json(
      {
        error: "Produk tidak ditemukan",
        nomor: parsed.nomorBersih,
        sumber: "https://cekbpom.pom.go.id",
      },
      404
    );
  }

  if (hasil.status === "error") {
    return c.json({ error: "Gagal mengakses data BPOM", detail: hasil.message }, 502);
  }

  return c.json({
    sumber: "https://cekbpom.pom.go.id",
    source: hasil.source,
    data: hasil.data,
  });
});

bpomRoute.post("/bulk", async (c) => {
  const body = await c.req.json<{ nomor: string[] }>();

  if (!body.nomor || !Array.isArray(body.nomor) || body.nomor.length === 0) {
    return c.json({ error: "Field 'nomor' harus berisi array nomor BPOM" }, 400);
  }

  if (body.nomor.length > BATAS_BULK) {
    return c.json({ error: `Maksimal ${BATAS_BULK} nomor per permintaan` }, 400);
  }

  const hasil = await Promise.all(
    body.nomor.map(async (nomor) => {
      const parsed = parseNomorBpom(nomor);
      if (!parsed.isValid) {
        return { nomor, error: "Format tidak valid" };
      }
      const result = await ambilProdukBpom(parsed.nomorBersih);
      if (result.status === "found") {
        return { nomor: parsed.nomorBersih, source: result.source, data: result.data };
      }
      if (result.status === "not_found") {
        return { nomor: parsed.nomorBersih, error: "Tidak ditemukan" };
      }
      return { nomor: parsed.nomorBersih, error: result.message };
    })
  );

  return c.json({
    sumber: "https://cekbpom.pom.go.id",
    total: hasil.length,
    ditemukan: hasil.filter((h) => "data" in h).length,
    data: hasil,
  });
});
