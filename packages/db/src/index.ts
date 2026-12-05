import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import * as schema from "./schema";

export * from "./schema";
export { schema };

const caminho = process.env.DATABASE_PATH ?? "../../data/agente.db";
mkdirSync(dirname(caminho), { recursive: true });

const sqlite = new Database(caminho);
sqlite.pragma("journal_mode = WAL");
sqlite.pragma("foreign_keys = ON");
sqlite.pragma("busy_timeout = 5000");

export const db = drizzle(sqlite, { schema });
export type DB = typeof db;
