import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { bpomRoute } from "./api/bpom.ts";
import { halalRoute } from "./api/halal.ts";
import { searchRoute } from "./api/search.ts";
import { barcodeRoute } from "./api/barcode.ts";
import { webhookRoute } from "./api/webhook.ts";
import { dashboardRoute } from "./api/dashboard.ts";
import { disklaimerMiddleware } from "./api/middleware-disclaimer.ts";
import { rateLimitMiddleware } from "./api/middleware-rate-limit.ts";
import { mulaiCronSync } from "./services/sync.ts";
import { CORS_ORIGIN } from "./constants/index.ts";

const app = new Hono();

app.use("*", logger());
app.use("*", cors({ origin: CORS_ORIGIN }));
app.use("/api/*", rateLimitMiddleware);
app.use("/api/*", disklaimerMiddleware);

app.get("/", (c) => {
  return c.json({
    name: "api-legalitas",
    version: "0.3.0",
    description: "API agregator legalitas produk Indonesia (BPOM & Halal)",
    endpoints: {
      bpom: "GET /api/bpom/:nomor",
      bpom_bulk: "POST /api/bpom/bulk",
      halal: "GET /api/halal/:nomor",
      halal_bulk: "POST /api/halal/bulk",
      barcode: "GET /api/barcode/:gtin",
      search_bpom: "GET /api/search/bpom?q=...",
      search_halal: "GET /api/search/halal?q=...",
      webhooks: "GET/POST/DELETE /api/webhooks",
      dashboard: "GET /api/dashboard",
    },
    disclaimer:
      "Data bersifat publik dari situs resmi pemerintah. Bukan sumber data otoritatif.",
  });
});

app.route("/api/bpom", bpomRoute);
app.route("/api/halal", halalRoute);
app.route("/api/search", searchRoute);
app.route("/api/barcode", barcodeRoute);
app.route("/api/webhooks", webhookRoute);
app.route("/api/dashboard", dashboardRoute);

mulaiCronSync();

export default {
  port: Number(process.env.PORT) || 3000,
  hostname: "0.0.0.0",
  fetch: app.fetch,
};

console.log("api-legalitas running on http://0.0.0.0:3000");
