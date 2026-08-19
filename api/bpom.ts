import { Hono } from "hono";

export const bpomRoute = new Hono();

bpomRoute.get("/:nomor", async (c) => {
  const nomor = c.req.param("nomor");
  return c.json({
    source: "bpom",
    nomor,
    message: "scraper belum diimplementasi",
  });
});
