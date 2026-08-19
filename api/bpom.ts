import { Hono } from "hono";
import { parseNomorBpom } from "../services/normalizer-bpom.ts";
import { ambilProdukBpom } from "../services/cache-bpom.ts";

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
