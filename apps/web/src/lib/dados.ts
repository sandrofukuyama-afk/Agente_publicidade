import "server-only";
import { connection } from "next/server";
import { count } from "drizzle-orm";
import { db, marcas, pacotes, produtos } from "@agente/db";

export async function resumoGeral() {
  await connection();
  const [[m], [p], [k]] = await Promise.all([
    db.select({ n: count() }).from(marcas),
    db.select({ n: count() }).from(produtos),
    db.select({ n: count() }).from(pacotes),
  ]);
  return { marcas: m.n, produtos: p.n, pacotes: k.n };
}
