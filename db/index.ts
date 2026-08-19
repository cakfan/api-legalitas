import { Database } from "bun:sqlite";
import { drizzle } from "drizzle-orm/bun-sqlite";
import * as schema from "./schema.ts";

const sqlite = new Database("legalitas.db");
sqlite.exec("PRAGMA journal_mode=WAL");
sqlite.exec("PRAGMA busy_timeout=5000");

export const db = drizzle(sqlite, { schema });
