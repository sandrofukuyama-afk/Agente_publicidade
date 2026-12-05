import "server-only";
import { connection } from "next/server";
import { asc, desc, eq, inArray } from "drizzle-orm";
import { ativos, db, marcas, pacotes, pecas, produtos, tarefas } from "@agente/db";
import { exigirDono } from "./auth";
import { linksAssinados } from "./arquivos";

export async function listarProdutos() {
  await connection();
  await exigirDono();
  const lista = await db
    .select({
      id: produtos.id,
      nome: produtos.nome,
      descricao: produtos.descricao,
      criadoEm: produtos.criadoEm,
      marca: marcas.nome,
    })
    .from(produtos)
    .innerJoin(marcas, eq(marcas.id, produtos.marcaId))
    .orderBy(desc(produtos.criadoEm))
    .limit(50);
  if (lista.length === 0) return [];

  const ids = lista.map((p) => p.id);
  const [fotos, pacs] = await Promise.all([
    db
      .select({ produtoId: ativos.produtoId, caminho: ativos.caminho })
      .from(ativos)
      .where(inArray(ativos.produtoId, ids))
      .orderBy(asc(ativos.caminho)),
    db
      .select({ produtoId: pacotes.produtoId, status: pacotes.status, criadoEm: pacotes.criadoEm })
      .from(pacotes)
      .where(inArray(pacotes.produtoId, ids))
      .orderBy(desc(pacotes.criadoEm)),
  ]);
  const capa = new Map<string, string>();
  for (const f of fotos) if (f.produtoId && !capa.has(f.produtoId)) capa.set(f.produtoId, f.caminho);
  const status = new Map<string, string>();
  for (const p of pacs) if (!status.has(p.produtoId)) status.set(p.produtoId, p.status);
  const links = await linksAssinados([...capa.values()]);

  return lista.map((p) => ({
    ...p,
    capaUrl: capa.has(p.id) ? (links.get(capa.get(p.id)!) ?? null) : null,
    status: status.get(p.id) ?? null,
  }));
}

export async function obterProduto(id: string) {
  await connection();
  await exigirDono();
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [p] = await db
    .select({ produto: produtos, marca: marcas.nome })
    .from(produtos)
    .innerJoin(marcas, eq(marcas.id, produtos.marcaId))
    .where(eq(produtos.id, id));
  if (!p) return null;
  const [fotos, pacs] = await Promise.all([
    db.select().from(ativos).where(eq(ativos.produtoId, id)).orderBy(asc(ativos.caminho)),
    db.select().from(pacotes).where(eq(pacotes.produtoId, id)).orderBy(desc(pacotes.criadoEm)),
  ]);
  const links = await linksAssinados(fotos.map((f) => f.caminho));
  const pacote = pacs[0];
  const [listaTarefas, listaPecas] = pacote
    ? await Promise.all([
        db
          .select({ tipo: tarefas.tipo, status: tarefas.status, erro: tarefas.erro, custo: tarefas.custo, tentativas: tarefas.tentativas })
          .from(tarefas)
          .where(eq(tarefas.pacoteId, pacote.id)),
        db.select().from(pecas).where(eq(pecas.pacoteId, pacote.id)).orderBy(asc(pecas.angulo), asc(pecas.rede), asc(pecas.formato)),
      ])
    : [[], []];
  return {
    ...p.produto,
    marca: p.marca,
    fotos: fotos.map((f) => ({ id: f.id, url: links.get(f.caminho) ?? null })),
    pacote: pacote ?? null,
    tarefas: listaTarefas,
    pecas: listaPecas,
  };
}
