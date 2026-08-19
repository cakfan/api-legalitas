import { describe, it, expect, beforeAll, afterAll } from "bun:test";
import app from "../index.ts";

let server: ReturnType<typeof Bun.serve>;

beforeAll(() => {
  server = Bun.serve({
    fetch: app.fetch,
    port: 0,
  });
});

afterAll(() => {
  server.stop();
});

const baseUrl = () => `http://localhost:${server.port}`;

describe("GET /", () => {
  it("mengembalikan info API", async () => {
    const res = await fetch(`${baseUrl()}/`);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.name).toBe("api-legalitas");
    expect(body.endpoints).toBeDefined();
  });
});

describe("GET /api/bpom/:nomor", () => {
  it("400 untuk format tidak valid", async () => {
    const res = await fetch(`${baseUrl()}/api/bpom/INVALID`);
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toContain("tidak valid");
  });

  it("200 dengan data untuk nomor valid", async () => {
    const res = await fetch(`${baseUrl()}/api/bpom/NA18261001914`);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.sumber).toContain("bpom");
    expect(body.data).toBeDefined();
    expect(body.data.nomorRegistrasi).toBe("NA18261001914");
    expect(body.disclaimer).toBeDefined();
  });

  it("404 untuk nomor tidak ditemukan", async () => {
    const res = await fetch(`${baseUrl()}/api/bpom/MD0000000000`);
    expect(res.status).toBe(404);
    const body = await res.json();
    expect(body.error).toContain("tidak ditemukan");
  });
});

describe("GET /api/halal/:nomor", () => {
  it("400 untuk format tidak valid", async () => {
    const res = await fetch(`${baseUrl()}/api/halal/INVALID`);
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toContain("tidak valid");
  });

  it("200 dengan data untuk nomor valid", async () => {
    const res = await fetch(`${baseUrl()}/api/halal/ID33110079958710826`);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.sumber).toContain("halal");
    expect(body.data).toBeDefined();
    expect(body.totalItems).toBeGreaterThan(0);
    expect(body.disclaimer).toBeDefined();
  });
});
