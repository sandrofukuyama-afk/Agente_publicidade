"use server";

import { inArray, sql } from "drizzle-orm";
import { configuracoes, db } from "@agente/db";
import { exigirDono } from "./auth";
import type { Estado } from "./acoes-auth";

const CHAVES = ["ANTHROPIC_API_KEY", "FAL_KEY"] as const;

/** Lista quais chaves já estão salvas no banco (nunca devolve o valor). */
export async function chavesSalvas() {
  await exigirDono();
  const linhas = await db
    .select({ chave: configuracoes.chave })
    .from(configuracoes)
    .where(inArray(configuracoes.chave, [...CHAVES]));
  return new Set(linhas.map((l) => l.chave));
}

async function salvar(chave: string, valor: string) {
  await db
    .insert(configuracoes)
    .values({ chave, valor })
    .onConflictDoUpdate({ target: configuracoes.chave, set: { valor, atualizadoEm: sql`now()` } });
}

/** Copia as chaves das variáveis da Vercel para o banco, onde o produtor do Zima lê. */
export async function trazerChavesDaVercel(_: Estado, _form: FormData): Promise<Estado> {
  await exigirDono();
  const copiadas: string[] = [];
  for (const k of CHAVES) {
    const v = process.env[k]?.trim();
    if (v) {
      await salvar(k, v);
      copiadas.push(k);
    }
  }
  if (!copiadas.length) return { erro: "Nenhuma chave encontrada nas variáveis da Vercel." };
  const faltam = CHAVES.filter((k) => !copiadas.includes(k));
  return { ok: `Copiadas: ${copiadas.join(", ")}.${faltam.length ? ` Não achei: ${faltam.join(", ")}.` : ""}` };
}

/** Salva uma chave digitada (campo só de escrita). */
export async function salvarChave(_: Estado, form: FormData): Promise<Estado> {
  await exigirDono();
  const chave = String(form.get("chave") ?? "");
  const valor = String(form.get("valor") ?? "").trim();
  if (!(CHAVES as readonly string[]).includes(chave)) return { erro: "Chave desconhecida." };
  if (valor.length < 20) return { erro: "Essa chave parece incompleta." };
  await salvar(chave, valor);
  return { ok: `${chave} salva.` };
}
