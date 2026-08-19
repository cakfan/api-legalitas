import type { MiddlewareHandler } from "hono";

const DISKLAIMER = {
  message:
    "Data bersifat publik dari situs resmi pemerintah. Bukan sumber data otoritatif — verifikasi selalu ke sumber resmi untuk kepastian hukum.",
  sumber_bpom: "https://cekbpom.pom.go.id",
  sumber_halal: "https://bpjph.halal.go.id",
};

export const disklaimerMiddleware: MiddlewareHandler = async (c, next) => {
  await next();

  if (c.res.status >= 400) return;

  const body = await c.res.json();
  const sumber =
    "sumber" in body
      ? (body.sumber as string)
      : undefined;

  const disklaimer = { ...DISKLAIMER };
  if (sumber?.includes("bpom")) {
    delete disklaimer.sumber_halal;
  } else if (sumber?.includes("halal")) {
    delete disklaimer.sumber_bpom;
  }

  c.res = c.json({ ...body, disclaimer: disklaimer });
};
