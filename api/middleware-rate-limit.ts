import type { MiddlewareHandler } from "hono";

const PERMINTAAN_PER_MENIT = 30;

const petaIp = new Map<string, { hit: number; resetPada: number }>();

export const rateLimitMiddleware: MiddlewareHandler = async (c, next) => {
  const forwardedFor = c.req.header("x-forwarded-for");
  const remoteAddr = c.env?.remoteAddress ?? "";
  const isTrustedProxy = forwardedFor && remoteAddr;

  const ip = isTrustedProxy
    ? forwardedFor.split(",")[0].trim()
    : remoteAddr || forwardedFor?.split(",")[0]?.trim() || c.req.header("x-real-ip") || "unknown";

  const sekarang = Date.now();
  const entri = petaIp.get(ip);

  if (!entri || sekarang > entri.resetPada) {
    petaIp.set(ip, { hit: 1, resetPada: sekarang + 60_000 });
    c.header("X-RateLimit-Limit", String(PERMINTAAN_PER_MENIT));
    c.header("X-RateLimit-Remaining", String(PERMINTAAN_PER_MENIT - 1));
    c.header("X-RateLimit-Reset", String(Math.ceil((sekarang + 60_000) / 1000)));
    await next();
    return;
  }

  if (entri.hit >= PERMINTAAN_PER_MENIT) {
    c.header("X-RateLimit-Limit", String(PERMINTAAN_PER_MENIT));
    c.header("X-RateLimit-Remaining", "0");
    c.header("X-RateLimit-Reset", String(Math.ceil(entri.resetPada / 1000)));
    c.header("Retry-After", String(Math.ceil((entri.resetPada - sekarang) / 1000)));
    return c.json({ error: "Terlalu banyak permintaan. Coba lagi nanti." }, 429);
  }

  entri.hit++;
  c.header("X-RateLimit-Limit", String(PERMINTAAN_PER_MENIT));
  c.header("X-RateLimit-Remaining", String(PERMINTAAN_PER_MENIT - entri.hit));
  c.header("X-RateLimit-Reset", String(Math.ceil(entri.resetPada / 1000)));
  await next();
};
