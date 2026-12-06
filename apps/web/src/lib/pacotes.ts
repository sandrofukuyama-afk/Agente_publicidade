import "server-only";
import { connection } from "next/server";
import { desc, eq } from "drizzle-orm";
import { pacotes, produtos, db } from "@agente/db";
import { exigirDono } from "./auth";

export async function pacotesRecentes() {
  await connection();
  await exigirDono();
  return db
    .select({ id: pacotes.id, titulo: pacotes.titulo, status: pacotes.status, etapa: pacotes.etapaAtual, criadoEm: pacotes.criadoEm, pedido: produtos.pedido })
    .from(pacotes)
    .innerJoin(produtos, eq(produtos.id, pacotes.produtoId))
    .orderBy(desc(pacotes.criadoEm))
    .limit(20);
}

export async function lerPacote(id: string) {
  await connection();
  await exigirDono();
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [p] = await db
    .select({
      id: pacotes.id,
      titulo: pacotes.titulo,
      status: pacotes.status,
      etapa: pacotes.etapaAtual,
      erro: pacotes.erro,
      custo: pacotes.custoReal,
      criadoEm: pacotes.criadoEm,
      concluidoEm: pacotes.concluidoEm,
      pedido: produtos.pedido,
    })
    .from(pacotes)
    .innerJoin(produtos, eq(produtos.id, pacotes.produtoId))
    .where(eq(pacotes.id, id));
  return p ?? null;
}
