import { describe, it, expect, afterAll } from "bun:test";
import { eq } from "drizzle-orm";
import { db } from "../db/index.ts";
import { produkBpom, produkHalal } from "../db/schema.ts";
import {
  cariKandidatLegalitasLokal,
  hitungSkorKecocokan,
  tokenUnik,
} from "./barcode-matcher.ts";

// Fixture dengan penanda TEST agar mudah dibersihkan dan tidak
// bentrok data hasil scraping asli.
const NOMOR_HALAL_1 = "IDTEST000000000001";
const NOMOR_HALAL_2 = "IDTEST000000000002";
const NOMOR_BPOM_1 = "NA12345000111";

function isiWaktu(): Date {
  return new Date();
}

beforeAllInsertFixtures();

function beforeAllInsertFixtures(): void {
  const now = isiWaktu();
  db.insert(produkHalal)
    .values([
      {
        id: "test-halal-1",
        namaProduk: "Teh Pucuk Harum Jasmine",
        namaPelakuUsaha: "Mayora Indah",
        nomorSertifikat: NOMOR_HALAL_1,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: "test-halal-2",
        namaProduk: "Teh Pucuk Harum Melati",
        namaPelakuUsaha: "Mayora Indah",
        nomorSertifikat: NOMOR_HALAL_2,
        createdAt: now,
        updatedAt: now,
      },
    ])
    .onConflictDoNothing()
    .run();

  db.insert(produkBpom)
    .values({
      productId: "test-bpom-1",
      kelasId: "test-kelas-1",
      nomorRegistrasi: NOMOR_BPOM_1,
      namaProduk: "Sari Roti Tawar",
      merek: "Sari Roti",
      namaProdusen: "Nippon Indosari Corpindo",
      status: "Aktif",
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoNothing()
    .run();
}

afterAll(() => {
  db.delete(produkHalal).where(eq(produkHalal.nomorSertifikat, NOMOR_HALAL_1)).run();
  db.delete(produkHalal).where(eq(produkHalal.nomorSertifikat, NOMOR_HALAL_2)).run();
  db.delete(produkBpom).where(eq(produkBpom.nomorRegistrasi, NOMOR_BPOM_1)).run();
});

describe("hitungSkorKecocokan", () => {
  it("0 jika salah satu set kosong", () => {
    expect(hitungSkorKecocokan(new Set(), tokenUnik("teh pucuk"))).toBe(0);
    expect(hitungSkorKecocokan(tokenUnik("teh pucuk"), new Set())).toBe(0);
  });

  it("1 jika semua token sumber ada di target", () => {
    const skor = hitungSkorKecocokan(
      tokenUnik("Teh Pucuk"),
      tokenUnik("Teh Pucuk Harum")
    );
    expect(skor).toBe(1);
  });

  it("fraksi parsial untuk kecocokan sebagian", () => {
    const skor = hitungSkorKecocokan(
      tokenUnik("teh pucuk susu"),
      tokenUnik("teh pucuk harum")
    );
    expect(skor).toBeCloseTo(2 / 3);
  });
});

describe("tokenUnik", () => {
  it("lowercase, pecah non-alfanumerik, buang token pendek", () => {
    const token = tokenUnik("Teh Pucuk-Harum 350 ml!");
    expect([...token].sort()).toEqual(["350", "harum", "ml", "pucuk", "teh"]);
  });
});

describe("cariKandidatLegalitasLokal", () => {
  it("menemukan kandidat bpom tunggal dengan skor penuh", () => {
    const tokenSet = tokenUnik("Sari Roti Tawar Sari Roti");
    const hasil = cariKandidatLegalitasLokal(tokenSet);
    expect(hasil.bpom).toHaveLength(1);
    expect(hasil.bpom[0]?.nomor).toBe(NOMOR_BPOM_1);
    expect(hasil.bpom[0]?.skor).toBeGreaterThanOrEqual(0.7);
    // tidak ada produk halal bernama mirip roti di fixture
    expect(hasil.halal).toHaveLength(0);
  });

  it("mengembalikan dua kandidat saat ambigu (dua varian teh)", () => {
    const tokenSet = tokenUnik("Teh Pucuk Harum Jasmine Mayora");
    const hasil = cariKandidatLegalitasLokal(tokenSet);
    // Jasmine & Melati sama-sama lolos ambang -> pemanggil wajib
    // menolak auto-link karena kandidat tidak tunggal.
    expect(hasil.halal.length).toBe(2);
    const nomor = hasil.halal.map((k) => k.nomor).sort();
    expect(nomor).toEqual([NOMOR_HALAL_1, NOMOR_HALAL_2].sort());
  });

  it("tidak menemukan apa pun untuk nama tak dikenal", () => {
    const hasil = cariKandidatLegalitasLokal(tokenUnik("Kopi Luwak Premium"));
    expect(hasil.halal).toHaveLength(0);
    expect(hasil.bpom).toHaveLength(0);
  });
});
