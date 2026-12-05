"use server";

import { after } from "next/server";
import { eq } from "drizzle-orm";
import { db, pacotes } from "@agente/db";
import { exigirDono } from "./auth";
import { processarPacote, reiniciarEtapaComFalha } from "./producao/motor";

async function pacoteExiste(pacoteId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(pacoteId)) return false;
  const [p] = await db.select({ id: pacotes.id }).from(pacotes).where(eq(pacotes.id, pacoteId));
  return !!p;
}

/** Chamado pela tela do produto enquanto o pacote não termina: retoma a produção se ela parou no meio. */
export async function continuarProducao(pacoteId: string) {
  await exigirDono();
  if (!(await pacoteExiste(pacoteId))) return;
  after(() => processarPacote(pacoteId));
}

/** Botão "Tentar de novo" quando uma etapa falhou. */
export async function tentarDeNovo(pacoteId: string) {
  await exigirDono();
  if (!(await pacoteExiste(pacoteId))) return;
  await reiniciarEtapaComFalha(pacoteId);
  after(() => processarPacote(pacoteId));
}
