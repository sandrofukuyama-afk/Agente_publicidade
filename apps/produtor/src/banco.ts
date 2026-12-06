import "./config"; // carrega o .env antes de abrir a conexão com o banco
import { eq, sql } from "drizzle-orm";
import { configuracoes, db } from "@agente/db";

export { db };

export async function lerConfig(chave: string) {
  const [linha] = await db.select().from(configuracoes).where(eq(configuracoes.chave, chave));
  return linha?.valor ?? null;
}

export async function gravarConfig(chave: string, valor: string) {
  await db
    .insert(configuracoes)
    .values({ chave, valor })
    .onConflictDoUpdate({ target: configuracoes.chave, set: { valor, atualizadoEm: sql`now()` } });
}

/** Chave de IA: a definida pela tela Conta do app tem prioridade sobre o .env. */
export async function chaveIA(nome: "ANTHROPIC_API_KEY" | "FAL_KEY") {
  return (await lerConfig(nome)) ?? process.env[nome] ?? null;
}
