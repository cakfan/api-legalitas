import { Hono } from "hono";
import { eq } from "drizzle-orm";
import { db } from "../db/index.ts";
import { webhooks } from "../db/schema.ts";

export const webhookRoute = new Hono();

webhookRoute.get("/", async (c) => {
  const semua = db.select().from(webhooks).all();
  return c.json({ total: semua.length, data: semua });
});

webhookRoute.post("/", async (c) => {
  const body = await c.req.json<{ url: string; hariSebelumKadaluarsa?: number }>();

  if (!body.url || !body.url.startsWith("http")) {
    return c.json({ error: "URL webhook tidak valid" }, 400);
  }

  const hari = body.hariSebelumKadaluarsa ?? 30;

  const hasil = db
    .insert(webhooks)
    .values({
      url: body.url,
      event: "expiry_warning",
      hariSebelumKadaluarsa: hari,
      aktif: true,
      createdAt: new Date(),
    })
    .returning()
    .get();

  return c.json({ message: "Webhook terdaftar", data: hasil }, 201);
});

webhookRoute.delete("/:id", async (c) => {
  const id = parseInt(c.req.param("id"));
  db.delete(webhooks).where(eq(webhooks.id, id)).run();
  return c.json({ message: "Webhook dihapus" });
});
