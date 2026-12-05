import "server-only";
import { and, asc, eq, gte, sql } from "drizzle-orm";
import { ativos, db, marcas, pacotes, pecas, produtos, tarefas } from "@agente/db";
import { linksAssinados } from "../arquivos";
import {
  analista,
  estrategista,
  redator,
  revisor,
  type Analise,
  type Briefing,
  type Estrategia,
  type Peca,
} from "./agentes";

/** Etapas da linha de produção, na ordem. */
export const ETAPAS = [
  { tipo: "analise", rotulo: "Analisando as fotos" },
  { tipo: "estrategia", rotulo: "Criando a estratégia" },
  { tipo: "redacao", rotulo: "Escrevendo os textos" },
  { tipo: "revisao", rotulo: "Revisando" },
] as const;
type TipoEtapa = (typeof ETAPAS)[number]["tipo"];

const MAX_TENTATIVAS = 3;
/** Uma etapa "executando" há mais que isso é considerada travada (função encerrada no meio). */
const TRAVADA_MS = 6 * 60 * 1000;
/** Não começa etapa nova depois deste tempo na mesma execução (limite de 300 s da Vercel). */
const ORCAMENTO_MS = 170 * 1000;

/** Cria as tarefas de um pacote novo (chamar dentro da transação do envio). */
export function tarefasIniciais(pacoteId: string) {
  return ETAPAS.map((e) => ({ pacoteId, tipo: e.tipo }));
}

async function gastoDoMes() {
  const [r] = await db
    .select({ total: sql<number>`coalesce(sum(${tarefas.custo}), 0)` })
    .from(tarefas)
    .where(gte(tarefas.criadoEm, sql`date_trunc('month', now())`));
  return Number(r.total);
}

async function montarBriefing(pacoteId: string) {
  const [linha] = await db
    .select({ produto: produtos, marca: marcas })
    .from(pacotes)
    .innerJoin(produtos, eq(produtos.id, pacotes.produtoId))
    .innerJoin(marcas, eq(marcas.id, produtos.marcaId))
    .where(eq(pacotes.id, pacoteId));
  if (!linha) throw new Error("Pacote não encontrado");
  const { produto, marca } = linha;
  const briefing: Briefing = {
    marca: {
      nome: marca.nome,
      tomDeVoz: marca.tomDeVoz,
      publicoAlvo: marca.publicoAlvo,
      evitar: marca.evitar,
      contato: marca.contato,
    },
    produto: {
      nome: produto.nome,
      descricao: produto.descricao ?? "",
      oferta: produto.oferta,
      chamada: produto.chamada,
      observacao: produto.observacao,
    },
  };
  return { briefing, produtoId: produto.id };
}

async function urlsDasFotos(produtoId: string) {
  const fotos = await db
    .select({ caminho: ativos.caminho, mime: ativos.mime })
    .from(ativos)
    .where(and(eq(ativos.produtoId, produtoId), eq(ativos.tipo, "foto_original")))
    .orderBy(asc(ativos.caminho));
  // O Claude lê JPEG, PNG, GIF e WEBP.
  const legiveis = fotos.filter((f) => /^image\/(jpeg|png|gif|webp)$/.test(f.mime));
  const links = await linksAssinados(legiveis.map((f) => f.caminho));
  return legiveis.map((f) => links.get(f.caminho)).filter((u): u is string => !!u);
}

async function executarEtapa(tipo: TipoEtapa, pacoteId: string, anteriores: Map<string, unknown>) {
  const { briefing, produtoId } = await montarBriefing(pacoteId);
  switch (tipo) {
    case "analise": {
      const fotos = await urlsDasFotos(produtoId);
      if (fotos.length === 0) throw new Error("Nenhuma foto em formato legível (JPG, PNG ou WEBP).");
      const r = await analista(briefing, fotos);
      await db.update(produtos).set({ analise: r.dados }).where(eq(produtos.id, produtoId));
      return r;
    }
    case "estrategia": {
      const r = await estrategista(briefing, anteriores.get("analise") as Analise);
      await db.update(pacotes).set({ estrategia: r.dados }).where(eq(pacotes.id, pacoteId));
      return r;
    }
    case "redacao":
      return redator(briefing, anteriores.get("analise") as Analise, anteriores.get("estrategia") as Estrategia);
    case "revisao": {
      const rascunho = (anteriores.get("redacao") as { pecas: Peca[] }).pecas;
      const r = await revisor(briefing, anteriores.get("analise") as Analise, rascunho);
      await db.transaction(async (tx) => {
        await tx.delete(pecas).where(eq(pecas.pacoteId, pacoteId));
        if (r.dados.pecas.length) {
          await tx.insert(pecas).values(
            r.dados.pecas.map((p) => ({
              pacoteId,
              rede: p.rede,
              formato: p.formato,
              angulo: p.angulo,
              titulo: p.titulo,
              legenda: p.legenda,
              hashtags: p.hashtags.map((h) => h.replace(/^#/, "")),
              roteiro: p.roteiro,
            })),
          );
        }
      });
      return r;
    }
  }
}

async function finalizar(pacoteId: string, status: "pronto" | "erro", erro?: string) {
  const [s] = await db
    .select({ total: sql<number>`coalesce(sum(${tarefas.custo}), 0)` })
    .from(tarefas)
    .where(eq(tarefas.pacoteId, pacoteId));
  await db
    .update(pacotes)
    .set({
      status,
      erro: erro ?? null,
      etapaAtual: status === "pronto" ? "concluído" : "parado",
      custoReal: Number(s.total),
      concluidoEm: status === "pronto" ? new Date() : null,
    })
    .where(eq(pacotes.id, pacoteId));
}

/**
 * Avança a produção de um pacote, uma etapa por vez, até terminar,
 * falhar ou acabar o tempo desta execução (aí outra execução continua).
 */
export async function processarPacote(pacoteId: string) {
  const inicio = Date.now();
  while (Date.now() - inicio < ORCAMENTO_MS) {
    const lista = await db.select().from(tarefas).where(eq(tarefas.pacoteId, pacoteId));
    const porTipo = new Map(lista.map((t) => [t.tipo, t]));
    const anteriores = new Map<string, unknown>();
    let proxima: (typeof lista)[number] | undefined;
    let indice = 0;
    for (const [i, e] of ETAPAS.entries()) {
      const t = porTipo.get(e.tipo);
      if (!t) return;
      if (t.status === "concluida") {
        anteriores.set(e.tipo, t.saida);
        continue;
      }
      proxima = t;
      indice = i;
      break;
    }

    if (!proxima) {
      await finalizar(pacoteId, "pronto");
      return;
    }
    if (proxima.status === "falhou") return;

    const travada =
      proxima.status === "executando" &&
      proxima.iniciadoEm &&
      Date.now() - proxima.iniciadoEm.getTime() > TRAVADA_MS;
    if (proxima.status === "executando" && !travada) return; // outra execução está cuidando

    const limite = Number(process.env.LIMITE_MENSAL_USD ?? 50);
    if ((await gastoDoMes()) >= limite) {
      await finalizar(pacoteId, "erro", `Limite mensal de US$ ${limite} atingido. Aumente LIMITE_MENSAL_USD para continuar.`);
      return;
    }

    // Reserva a etapa (só uma execução consegue).
    const [reservada] = await db
      .update(tarefas)
      .set({ status: "executando", iniciadoEm: new Date(), tentativas: sql`${tarefas.tentativas} + 1`, erro: null })
      .where(
        and(
          eq(tarefas.id, proxima.id),
          proxima.status === "executando"
            ? sql`${tarefas.status} = 'executando' and ${tarefas.iniciadoEm} < now() - interval '6 minutes'`
            : eq(tarefas.status, "pendente"),
        ),
      )
      .returning();
    if (!reservada) return;

    await db
      .update(pacotes)
      .set({ status: "produzindo", etapaAtual: ETAPAS[indice].rotulo, erro: null })
      .where(eq(pacotes.id, pacoteId));

    try {
      const r = await executarEtapa(reservada.tipo as TipoEtapa, pacoteId, anteriores);
      await db
        .update(tarefas)
        .set({ status: "concluida", saida: r.dados as Record<string, unknown>, custo: sql`${tarefas.custo} + ${r.custo}`, concluidoEm: new Date() })
        .where(eq(tarefas.id, reservada.id));
    } catch (e) {
      const mensagem = e instanceof Error ? e.message : String(e);
      console.error(`[producao] ${reservada.tipo} falhou:`, e);
      const esgotou = reservada.tentativas >= MAX_TENTATIVAS;
      await db
        .update(tarefas)
        .set({ status: esgotou ? "falhou" : "pendente", erro: mensagem })
        .where(eq(tarefas.id, reservada.id));
      if (esgotou) {
        await finalizar(pacoteId, "erro", `${ETAPAS[indice].rotulo}: ${mensagem}`);
        return;
      }
    }
  }
}

/** Recoloca na fila a etapa que falhou (botão "Tentar de novo"). */
export async function reiniciarEtapaComFalha(pacoteId: string) {
  await db
    .update(tarefas)
    .set({ status: "pendente", tentativas: 0, erro: null })
    .where(and(eq(tarefas.pacoteId, pacoteId), eq(tarefas.status, "falhou")));
  await db.update(pacotes).set({ status: "na_fila", erro: null, etapaAtual: "aguardando produção" }).where(eq(pacotes.id, pacoteId));
}
