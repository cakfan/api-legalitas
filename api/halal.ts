import { Hono } from "hono";

export const halalRoute = new Hono();

halalRoute.get("/:nomor", async (c) => {
  const nomor = c.req.param("nomor");
  return c.json({
    source: "halal",
    nomor,
    message: "scraper belum diimplementasi",
  });
});
