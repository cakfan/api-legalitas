import { Database } from "bun:sqlite";
import { drizzle } from "drizzle-orm/bun-sqlite";
import { migrate } from "drizzle-orm/bun-sqlite/migrator";
import { join } from "node:path";
import * as schema from "./schema.ts";

// DB_PATH memungkinkan lokasi file SQLite diganti (mis. volume Fly atau
// database terpisah untuk pengujian) tanpa mengubah kode.
const sqlite = new Database(process.env.DB_PATH ?? "legalitas.db");
sqlite.exec("PRAGMA journal_mode=WAL");
sqlite.exec("PRAGMA busy_timeout=5000");

export const db = drizzle(sqlite, { schema });

// Pastikan skema DB selalu ter-migrate saat startup.
// Penting di produksi: volume /data bisa kosong (DB baru) sehingga
// tanpa langkah ini semua query gagal "no such table" -> 500.
// Path absolut via import.meta.dir agar valid dari CWD mana pun
// (di container CWD=/data, folder migrasi ada di /app/drizzle).
migrate(db, {
  migrationsFolder: join(import.meta.dir, "..", "drizzle"),
});
