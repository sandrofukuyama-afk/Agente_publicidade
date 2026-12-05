"use server";

import { after } from "next/server";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { ativos, db, marcas, pacotes, produtos, tarefas } from "@agente/db";
import { exigirDono } from "./auth";
import { processarPacote, tarefasIniciais } from "./producao/motor";

export type EstadoProduto = { erro?: string } | undefined;

const texto = (f: FormData, k: string) => {
  const v = String(f.get(k) ?? "").trim();
  return v === "" ? null : v;
};

type Foto = { caminho: string; mime: string; bytes: number; largura?: number; altura?: number };

/**
 * As fotos já foram enviadas pelo navegador direto ao Storage em
 * produtos/<id-do-produto>/foto-N.ext. Aqui criamos o produto com esse id,
 * registramos as fotos e colocamos um pacote na fila de produção.
 */
export async function enviarProduto(_: EstadoProduto, f: FormData): Promise<EstadoProduto> {
  await exigirDono();
  const id = texto(f, "id");
  const marcaId = texto(f, "marcaId");
  const descricao = texto(f, "descricao");
  if (!id || !/^[0-9a-f-]{36}$/i.test(id)) return { erro: "Envio inválido, recarregue a página." };
  if (!marcaId) return { erro: "Escolha a marca." };
  if (!descricao) return { erro: "Escreva uma descrição do produto." };

  let fotos: Foto[] = [];
  try {
    fotos = JSON.parse(String(f.get("fotos") ?? "[]"));
  } catch {}
  const padrao = new RegExp(`^produtos/${id}/foto-\\d{1,2}\\.(jpg|png|webp|heic)$`);
  fotos = fotos.filter((x) => typeof x?.caminho === "string" && padrao.test(x.caminho)).slice(0, 10);
  if (fotos.length === 0) return { erro: "Envie pelo menos uma foto do produto." };

  const [marca] = await db.select({ id: marcas.id }).from(marcas).where(eq(marcas.id, marcaId));
  if (!marca) return { erro: "Marca não encontrada." };

  const pacoteId = await db.transaction(async (tx) => {
    await tx.insert(produtos).values({
      id,
      marcaId,
      nome: texto(f, "nome"),
      descricao,
      oferta: texto(f, "oferta"),
      chamada: texto(f, "chamada"),
      observacao: texto(f, "observacao"),
    });
    await tx.insert(ativos).values(
      fotos.map((x) => ({
        tipo: "foto_original" as const,
        caminho: x.caminho,
        mime: String(x.mime || "image/jpeg").slice(0, 50),
        bytes: Number(x.bytes) || null,
        largura: Number(x.largura) || null,
        altura: Number(x.altura) || null,
        produtoId: id,
      })),
    );
    const [pacote] = await tx
      .insert(pacotes)
      .values({ produtoId: id, etapaAtual: "aguardando produção" })
      .returning({ id: pacotes.id });
    await tx.insert(tarefas).values(tarefasIniciais(pacote.id));
    return pacote.id;
  });

  // A produção roda depois que a resposta é enviada; a tela acompanha o andamento.
  after(() => processarPacote(pacoteId));

  redirect(`/produtos/${id}`);
}
