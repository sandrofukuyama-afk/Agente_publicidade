"use server";

import { pacotes, produtos, db } from "@agente/db";
import { exigirDono } from "./auth";
import { assinatura, estadoProdutor } from "./produtor";

/** 1º passo: reserva o id do pacote e devolve o endereço assinado para o celular mandar as fotos ao Zima. */
export async function prepararEnvio() {
  await exigirDono();
  const p = await estadoProdutor();
  if (!p.online || !p.url || !p.segredo) {
    return { erro: "O servidor Zima está desligado ou sem conexão. Ligue-o e tente de novo." } as const;
  }
  const pacoteId = crypto.randomUUID();
  return { pacoteId, base: `${p.url}/enviar/${pacoteId}`, query: assinatura(p.segredo, `enviar/${pacoteId}`, 1) } as const;
}

/** 2º passo (fotos já no Zima): cria o pedido na fila. */
export async function confirmarEnvio(pacoteId: string, pedido: string, fotos: number) {
  await exigirDono();
  if (!/^[0-9a-f-]{36}$/i.test(pacoteId) || fotos < 1) return { erro: "Envio inválido." } as const;
  const texto = pedido.trim().slice(0, 2000) || null;
  const [prod] = await db.insert(produtos).values({ pedido: texto }).returning({ id: produtos.id });
  await db.insert(pacotes).values({ id: pacoteId, produtoId: prod.id, status: "na_fila", etapaAtual: "Na fila" });
  return { ok: true as const, id: pacoteId };
}

/** Recoloca um pacote com erro na fila; o produtor continua de onde parou. */
export async function tentarPacoteDeNovo(pacoteId: string) {
  await exigirDono();
  const { eq } = await import("drizzle-orm");
  await db.update(pacotes).set({ status: "na_fila", erro: null, etapaAtual: "Na fila" }).where(eq(pacotes.id, pacoteId));
}
