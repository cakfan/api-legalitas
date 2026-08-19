import type { MiddlewareHandler } from "hono";

const DISKLAIMER_PUSAT =
  "Data bersifat publik dari situs resmi pemerintah. Bukan sumber data otoritatif — verifikasi selalu ke sumber resmi untuk kepastian hukum.";

export const disklaimerMiddleware: MiddlewareHandler = async (c, next) => {
  await next();

  if (c.res.status >= 400) return;

  const contentType = c.res.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return;

  let body: Record<string, unknown>;
  try {
    body = await c.res.json();
  } catch {
    return;
  }

  if (!body || typeof body !== "object") return;

  const sumber = "sumber" in body ? String(body.sumber) : undefined;

  let sumberLinks: string[] = [];
  if (sumber?.includes("bpom")) {
    sumberLinks = ["https://cekbpom.pom.go.id"];
  } else if (sumber?.includes("halal")) {
    sumberLinks = ["https://bpjph.halal.go.id"];
  } else {
    sumberLinks = ["https://cekbpom.pom.go.id", "https://bpjph.halal.go.id"];
  }

  const disklaimer = {
    message: DISKLAIMER_PUSAT,
    sumber: sumberLinks,
  };

  const headers = new Headers(c.res.headers);
  c.res = new Response(JSON.stringify({ ...body, disclaimer: disklaimer }), {
    status: c.res.status,
    statusText: c.res.statusText,
    headers,
  });
};
