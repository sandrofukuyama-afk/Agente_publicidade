import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

export * from "./schema";
export { schema };

const url = process.env.DATABASE_URL;
if (!url) console.warn("[db] DATABASE_URL não configurada (veja .env.example)");

// Reaproveita a conexão entre recarregamentos do servidor de desenvolvimento.
const g = globalThis as unknown as { __sql?: ReturnType<typeof postgres> };

// Pooler do Supabase em modo transação (porta 6543) não aceita prepared statements.
const sql = g.__sql ?? postgres(url || "postgres://sem-DATABASE_URL@localhost/agente", { prepare: false, max: 5 });
if (process.env.NODE_ENV !== "production") g.__sql = sql;

export const db = drizzle(sql, { schema });
export type DB = typeof db;
