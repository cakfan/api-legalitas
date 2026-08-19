import { Hono } from "hono";
import { eq } from "drizzle-orm";
import { db } from "../db/index.ts";
import { webhooks } from "../db/schema.ts";
import { IP_PRIVATE_REGEX, API_KEY_WEBHOOK, API_KEY_HEADER } from "../constants/index.ts";

export const webhookRoute = new Hono();

webhookRoute.use("/*", async (c, next) => {
  if (!API_KEY_WEBHOOK) return next();
  const key = c.req.header(API_KEY_HEADER);
  if (key !== API_KEY_WEBHOOK) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  return next();
});

webhookRoute.get("/", async (c) => {
  const semua = db.select().from(webhooks).all();
  return c.json({ total: semua.length, data: semua });
});

webhookRoute.post("/", async (c) => {
  let body: { url?: string; hariSebelumKadaluarsa?: number };
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Body harus JSON valid" }, 400);
  }

  if (!body.url || typeof body.url !== "string" || !body.url.startsWith("http")) {
    return c.json({ error: "URL webhook tidak valid" }, 400);
  }

  try {
    const parsed = new URL(body.url);
    if (IP_PRIVATE_REGEX.test(parsed.hostname)) {
      return c.json({ error: "URL webhook tidak boleh mengarah ke IP private/localhost" }, 400);
    }
  } catch {
    return c.json({ error: "URL webhook tidak valid" }, 400);
  }

  const hari = Number.isFinite(body.hariSebelumKadaluarsa) ? Math.max(1, Math.min(365, body.hariSebelumKadaluarsa!)) : 30;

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
  const id = parseInt(c.req.param("id"), 10);
  if (Number.isNaN(id) || id <= 0) {
    return c.json({ error: "ID webhook tidak valid" }, 400);
  }
  const hasil = db.delete(webhooks).where(eq(webhooks.id, id)).run();
  if (hasil.changes === 0) {
    return c.json({ error: "Webhook tidak ditemukan" }, 404);
  }
  return c.json({ message: "Webhook dihapus" });
});
