import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { bpomRoute } from "./api/bpom.ts";
import { halalRoute } from "./api/halal.ts";
import { disklaimerMiddleware } from "./api/middleware-disclaimer.ts";
import { rateLimitMiddleware } from "./api/middleware-rate-limit.ts";
import { mulaiCronSync } from "./services/sync.ts";

const app = new Hono();

app.use("*", logger());
app.use("*", cors());
app.use("/api/*", rateLimitMiddleware);
app.use("/api/*", disklaimerMiddleware);

app.get("/", (c) => {
  return c.json({
    name: "api-legalitas",
    version: "0.1.0",
    description: "API agregator legalitas produk Indonesia (BPOM & Halal)",
    endpoints: {
      bpom: "/api/bpom/:nomor",
      halal: "/api/halal/:nomor",
    },
    disclaimer:
      "Data bersifat publik dari situs resmi pemerintah. Bukan sumber data otoritatif.",
  });
});

app.route("/api/bpom", bpomRoute);
app.route("/api/halal", halalRoute);

mulaiCronSync();

export default {
  port: 3000,
  fetch: app.fetch,
};

console.log("api-legalitas running on http://localhost:3000");
