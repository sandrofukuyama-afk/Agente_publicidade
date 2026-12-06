/**
 * Linha de produção de um pacote, no Zima.
 * Cada etapa grava o resultado em trabalho/<etapa>.json; se o produtor reiniciar no meio,
 * as etapas prontas são puladas (nada é cobrado duas vezes).
 */
import fs from "node:fs/promises";
import { and, eq, gte, sql } from "drizzle-orm";
import { pacotes, produtos, tarefas } from "@agente/db";
import { db, lerConfig } from "./banco";
import { CUSTO_FAL } from "./config";
import { caminhoNoPacote, fotosOriginais, gravar, gravarJson, lerJson } from "./arquivos";
import { analisar, criar, pesquisar, type Analise, type Criacao, type Pesquisa } from "./agentes";
import { fotoParaAnalise, imagemParaSite, recortar, recorteAparado } from "./imagens";
import { gerarCartaz, panfletoParaImpressao, type FormatoCartaz, type Loja } from "./cartazes";
import { gerarQuadro, gerarSobreposicao } from "./artes";
import { FORMATOS, baixarVideo, capa, enviarVideo, montarVideo, situacaoVideo, videoSemIA, type Formato } from "./video";
import { subirParaFal } from "./fal";
import { ChaveFaltando } from "./claude";

export const ETAPAS = {
  analise: "Lendo as fotos",
  pesquisa: "Pesquisando especificações e preços",
  criacao: "Escrevendo os textos",
  site: "Recortando o produto para o site",
  cartazes: "Criando post, story e panfleto",
  videos: "Gerando os vídeos",
  textos: "Organizando o pacote",
} as const;
type Etapa = keyof typeof ETAPAS;

type Contexto = {
  pacoteId: string;
  pedido: string | null;
  fotos: string[]; // caminhos relativos (originais/foto-N.ext)
  loja: Loja & { contato: string | null };
  avisos: string[];
};

const mime = (arq: string) => (arq.endsWith(".png") ? "image/png" : arq.endsWith(".webp") ? "image/webp" : "image/jpeg");
const lerArquivo = (id: string, rel: string) => fs.readFile(caminhoNoPacote(id, rel));

/* ---------- Registro das etapas (tabela tarefas + custo do pacote) ---------- */

async function registrar<T>(ctx: Contexto, etapa: Etapa, fazer: () => Promise<{ dados: T; custo: number }>): Promise<T> {
  const pronto = await lerJson<{ dados: T }>(ctx.pacoteId, `trabalho/${etapa}.json`);
  if (pronto) return pronto.dados;

  await db.update(pacotes).set({ status: "produzindo", etapaAtual: ETAPAS[etapa] }).where(eq(pacotes.id, ctx.pacoteId));
  const [t] = await db
    .insert(tarefas)
    .values({ pacoteId: ctx.pacoteId, tipo: etapa, status: "executando", iniciadoEm: new Date(), tentativas: 1 })
    .returning({ id: tarefas.id });
  try {
    const { dados, custo } = await fazer();
    await gravarJson(ctx.pacoteId, `trabalho/${etapa}.json`, { dados });
    await db.update(tarefas).set({ status: "concluida", custo, concluidoEm: new Date() }).where(eq(tarefas.id, t.id));
    await db
      .update(pacotes)
      .set({ custoReal: sql`${pacotes.custoReal} + ${custo}` })
      .where(eq(pacotes.id, ctx.pacoteId));
    return dados;
  } catch (e) {
    await db
      .update(tarefas)
      .set({ status: "falhou", erro: e instanceof Error ? e.message.slice(0, 500) : String(e), concluidoEm: new Date() })
      .where(eq(tarefas.id, t.id));
    throw e;
  }
}

/** Tenta de novo erros passageiros (rede, fila da fal.ai). Chave faltando não adianta repetir. */
async function comRepeticao<T>(fazer: () => Promise<T>, vezes = 3): Promise<T> {
  let ultimo: unknown;
  for (let i = 0; i < vezes; i++) {
    try {
      return await fazer();
    } catch (e) {
      if (e instanceof ChaveFaltando) throw e;
      ultimo = e;
      console.warn(`[producao] falhou (tentativa ${i + 1}/${vezes}):`, e instanceof Error ? e.message : e);
      await new Promise((r) => setTimeout(r, 5000 * (i + 1)));
    }
  }
  throw ultimo;
}

/* ---------- Etapas ---------- */

async function etapaAnalise(ctx: Contexto) {
  return registrar(ctx, "analise", async () => {
    const fotos = await Promise.all(
      ctx.fotos.slice(0, 8).map(async (f) => ({ base64: (await fotoParaAnalise(await lerArquivo(ctx.pacoteId, f))).toString("base64"), mime: "image/jpeg" })),
    );
    return comRepeticao(() => analisar(fotos, ctx.pedido));
  });
}

async function etapaPesquisa(ctx: Contexto, analise: Analise) {
  try {
    return await registrar(ctx, "pesquisa", () => comRepeticao(() => pesquisar(analise, ctx.pedido)));
  } catch (e) {
    if (e instanceof ChaveFaltando) throw e;
    ctx.avisos.push("Não consegui pesquisar na internet; o site saiu sem preços de referência.");
    return null;
  }
}

async function etapaCriacao(ctx: Contexto, analise: Analise, pesquisa: Pesquisa | null) {
  const c = await registrar(ctx, "criacao", () =>
    comRepeticao(() => criar(analise, pesquisa, ctx.pedido, { nome: ctx.loja.nome, contatoPadrao: ctx.loja.contato, site: ctx.loja.site, appUrl: ctx.loja.appUrl })),
  );
  // Garantia: o contato da loja sai sempre, mesmo se o redator esquecer.
  if (!c.contato && ctx.loja.contato) c.contato = ctx.loja.contato;
  return c;
}

/** Fotos para o site (fundo branco e cinza) + recorte da melhor foto para os vídeos. */
async function etapaSite(ctx: Contexto, analise: Analise) {
  try {
    return await registrar(ctx, "site", async () => {
      let custo = 0;
      const indiceMelhor = Math.min(Math.max(analise.melhor_foto - 1, 0), ctx.fotos.length - 1);
      const boas = ctx.fotos.slice(0, 6);
      let principal: string | null = null;
      for (const [i, f] of boas.entries()) {
        const recorte = await comRepeticao(async () => recortar(await lerArquivo(ctx.pacoteId, f)));
        custo += CUSTO_FAL.recortePorImagem;
        await gravar(ctx.pacoteId, `site/produto-${i + 1}-fundo-branco.jpg`, await imagemParaSite(recorte, "branco"));
        await gravar(ctx.pacoteId, `site/produto-${i + 1}-fundo-cinza.jpg`, await imagemParaSite(recorte, "cinza"));
        if (i === indiceMelhor || (principal === null && i === boas.length - 1)) {
          principal = "trabalho/recorte-principal.png";
          await gravar(ctx.pacoteId, principal, await recorteAparado(recorte));
        }
      }
      return { dados: { principal }, custo };
    });
  } catch (e) {
    if (e instanceof ChaveFaltando) throw e;
    ctx.avisos.push("O recorte do produto falhou; o site ficou sem as fotos tratadas.");
    return { principal: null };
  }
}

async function etapaCartazes(ctx: Contexto, analise: Analise, c: Criacao) {
  return registrar(ctx, "cartazes", async () => {
    const indice = Math.min(Math.max(analise.melhor_foto - 1, 0), ctx.fotos.length - 1);
    const original = await lerArquivo(ctx.pacoteId, ctx.fotos[indice]);
    const sharp = (await import("sharp")).default;
    const foto = await sharp(original).rotate().resize(1536, 1536, { fit: "inside" }).jpeg({ quality: 92 }).toBuffer();
    const fotoUrl = await subirParaFal(foto, "produto.jpg", mime("x.jpg"));
    const destino: Record<FormatoCartaz, string> = {
      post: "instagram-facebook/post-4x5.png",
      story: "instagram-facebook/story-9x16.png",
      panfleto: "impressao/panfleto.png",
    };
    let custo = 0;
    const avisos: string[] = [];
    await Promise.all(
      (["post", "story", "panfleto"] as const).map(async (formato) => {
        try {
          const r = await comRepeticao(() => gerarCartaz({ foto, fotoUrl, c, formato, loja: ctx.loja }), 2);
          custo += r.custo;
          if (r.avisos.length) avisos.push(`${formato}: confira — ${r.avisos.join("; ")}`);
          if (formato === "panfleto") {
            const p = await panfletoParaImpressao(r.imagem);
            await gravar(ctx.pacoteId, "impressao/panfleto-A4.pdf", p.a4);
            await gravar(ctx.pacoteId, "impressao/panfleto-A3.pdf", p.a3);
            await gravar(ctx.pacoteId, "impressao/panfleto.png", p.png);
            await gravar(ctx.pacoteId, "impressao/previa.jpg", p.previa);
          } else {
            await gravar(ctx.pacoteId, destino[formato], r.imagem);
          }
        } catch (e) {
          if (e instanceof ChaveFaltando) throw e;
          avisos.push(`${formato}: não foi gerado (${e instanceof Error ? e.message : e})`);
        }
      }),
    );
    return { dados: { avisos }, custo };
  });
}

/**
 * Tenta carregar o cartaz da IA para um formato de vídeo.
 * - vertical (9:16): usa o story; já está no tamanho certo.
 * - tv (16:9): usa o post, centralizado em fundo azul escuro (mesmo tom do cartaz).
 * Devolve null se o arquivo ainda não existir (cartaz falhou ou não foi gerado).
 */
async function quadroDoCartaz(pacoteId: string, formato: Formato): Promise<Buffer | null> {
  const sharp = (await import("sharp")).default;
  const BG = { r: 10, g: 26, b: 107, alpha: 255 } as const;
  if (formato === "vertical") {
    try {
      const img = await lerArquivo(pacoteId, "instagram-facebook/story-9x16.png");
      return sharp(img).jpeg({ quality: 93 }).toBuffer();
    } catch { return null; }
  }
  // tv: post 4:5 centralizado em 1920×1080 azul escuro
  try {
    const img = await lerArquivo(pacoteId, "instagram-facebook/post-4x5.png");
    return sharp(img)
      .resize(1920, 1080, { fit: "contain", background: BG })
      .jpeg({ quality: 93 })
      .toBuffer();
  } catch { return null; }
}

async function etapaVideos(ctx: Contexto, c: Criacao, recortePrincipal: string | null) {
  return registrar(ctx, "videos", async () => {
    const sharp = (await import("sharp")).default;
    const produto = recortePrincipal
      ? await lerArquivo(ctx.pacoteId, recortePrincipal)
      : await sharp(await lerArquivo(ctx.pacoteId, ctx.fotos[0])).rotate().resize(1600, 1600, { fit: "inside" }).png().toBuffer();
    const destino: Record<Formato, string> = { vertical: "tiktok-reels/video-9x16.mp4", tv: "tv/video-16x9.mp4" };
    let custo = 0;
    const avisos: string[] = [];

    // 1) Quadros e pedidos à fal.ai em paralelo (a espera é lá, não no Zima)
    const pedidos = await Promise.all(
      (Object.keys(FORMATOS) as Formato[]).map(async (formato) => {
        const { largura, altura, segundos } = FORMATOS[formato];
        // Prefere animar o cartaz da IA; recai no produto em fundo creme se não tiver.
        const cartaz = await quadroDoCartaz(ctx.pacoteId, formato);
        const usouCartaz = !!cartaz;
        const quadro = cartaz ?? await gerarQuadro(produto, largura, altura);
        const arqQuadro = await gravar(ctx.pacoteId, `trabalho/quadro-${formato}.jpg`, quadro);
        try {
          const requestId = await comRepeticao(() => enviarVideo(quadro, c.video.movimento_em_ingles, segundos), 2);
          return { formato, arqQuadro, requestId, usouCartaz };
        } catch (e) {
          if (e instanceof ChaveFaltando) throw e;
          return { formato, arqQuadro, requestId: null, usouCartaz };
        }
      }),
    );

    // 2) Espera, baixa e monta (ffmpeg um de cada vez, para não pesar o Zima)
    for (const p of pedidos) {
      const { largura, altura, segundos } = FORMATOS[p.formato];
      const bruto = caminhoNoPacote(ctx.pacoteId, `trabalho/video-${p.formato}-bruto.mp4`);
      let animadoPorIA = false;
      if (p.requestId) {
        try {
          const limite = Date.now() + 20 * 60_000;
          while ((await situacaoVideo(p.requestId)) !== "pronto") {
            if (Date.now() > limite) throw new Error("demorou demais");
            await new Promise((r) => setTimeout(r, 10_000));
          }
          await fs.writeFile(bruto, await baixarVideo(p.requestId));
          custo += CUSTO_FAL.videoPorSegundo * segundos;
          animadoPorIA = true;
        } catch (e) {
          avisos.push(`Vídeo ${p.formato === "tv" ? "da TV" : "vertical"}: animação por IA falhou (${e instanceof Error ? e.message : e}); usei zoom suave.`);
        }
      }
      if (!animadoPorIA) await videoSemIA({ quadro: p.arqQuadro, saida: bruto, formato: p.formato });
      // Sem cartaz da IA: sobrepõe a camada de texto por código (fallback).
      const camada = p.usouCartaz
        ? undefined
        : await gravar(ctx.pacoteId, `trabalho/camada-${p.formato}.png`, await gerarSobreposicao(c, largura, altura));
      const saida = caminhoNoPacote(ctx.pacoteId, destino[p.formato]);
      await montarVideo({ bruto, camada, saida, formato: p.formato });
      await capa(saida, saida.replace(/\.mp4$/, "-capa.jpg"));
    }
    return { dados: { avisos }, custo };
  });
}

/* ---------- Textos finais (ficam no Zima, não no banco) ---------- */

function hashtags(lista: string[]) {
  return lista.map((h) => `#${h.replace(/^#/, "").replace(/\s+/g, "")}`).join(" ");
}

async function etapaTextos(ctx: Contexto, analise: Analise, pesquisa: Pesquisa | null, c: Criacao) {
  const ig = `${c.instagram.legenda}\n\n${hashtags(c.instagram.hashtags)}`;
  const fb = `${c.facebook.legenda}\n\n${hashtags(c.facebook.hashtags)}`;
  const tt = `${c.tiktok.legenda}\n\n${hashtags(c.tiktok.hashtags)}`;
  await gravar(ctx.pacoteId, "instagram-facebook/legenda-instagram.txt", ig);
  await gravar(ctx.pacoteId, "instagram-facebook/legenda-facebook.txt", fb);
  await gravar(ctx.pacoteId, "instagram-facebook/texto-story.txt", c.story_texto);
  await gravar(ctx.pacoteId, "tiktok-reels/legenda.txt", tt);

  const s = c.site;
  const specs = s.especificacoes.map((e) => `| ${e.nome} | ${e.valor} |`).join("\n");
  const precos = pesquisa
    ? [
        pesquisa.faixa_novo ? `- **Novo:** ${pesquisa.faixa_novo}` : null,
        pesquisa.faixa_usado ? `- **Usado:** ${pesquisa.faixa_usado}` : null,
        ...pesquisa.precos_novo.slice(0, 5).map((p) => `  - Novo · ${p.loja}: ${p.preco}${p.url ? ` (${p.url})` : ""}`),
        ...pesquisa.precos_usado.slice(0, 5).map((p) => `  - Usado · ${p.loja}: ${p.preco}${p.url ? ` (${p.url})` : ""}`),
      ]
        .filter(Boolean)
        .join("\n")
    : "";
  const siteMd = `# ${s.titulo}\n\n${s.descricao}\n\n## Especificações\n\n| Item | Detalhe |\n|---|---|\n${specs}\n${s.ano_fabricacao ? `\n**Ano de fabricação:** ${s.ano_fabricacao}\n` : ""}${
    s.referencia_precos || precos ? `\n## Preços encontrados na internet (referência)\n\n${s.referencia_precos ?? ""}\n\n${precos}\n` : ""
  }`;
  await gravar(ctx.pacoteId, "site/descricao.md", siteMd);

  const textos = {
    titulo: c.titulo,
    preco: c.preco,
    instagram: ig,
    facebook: fb,
    tiktok: tt,
    story: c.story_texto,
    site: siteMd,
    avisos: [...analise.alertas, ...ctx.avisos],
  };
  await gravarJson(ctx.pacoteId, "textos.json", textos);
  await gravar(
    ctx.pacoteId,
    "textos.md",
    `# ${c.titulo}\n\n## Instagram\n\n${ig}\n\n## Facebook\n\n${fb}\n\n## TikTok / Reels\n\n${tt}\n\n## Story\n\n${c.story_texto}\n\n---\n\n${siteMd}`,
  );
}

/* ---------- Pacote inteiro ---------- */

export async function custoDoMes() {
  const inicio = new Date();
  inicio.setUTCDate(1);
  inicio.setUTCHours(0, 0, 0, 0);
  const [r] = await db
    .select({ total: sql<number>`coalesce(sum(${pacotes.custoReal}), 0)` })
    .from(pacotes)
    .where(gte(pacotes.criadoEm, inicio));
  return Number(r.total);
}

export async function produzirPacote(pacoteId: string) {
  const [p] = await db
    .select({ pedido: produtos.pedido, status: pacotes.status })
    .from(pacotes)
    .innerJoin(produtos, eq(produtos.id, pacotes.produtoId))
    .where(eq(pacotes.id, pacoteId));
  if (!p) return;

  const fotos = await fotosOriginais(pacoteId);
  if (!fotos.length) {
    await db.update(pacotes).set({ status: "erro", erro: "Nenhuma foto chegou ao servidor." }).where(eq(pacotes.id, pacoteId));
    return;
  }

  const ctx: Contexto = {
    pacoteId,
    pedido: p.pedido,
    fotos,
    loja: {
      nome: await lerConfig("loja_nome"),
      site: await lerConfig("site_loja"),
      appUrl: await lerConfig("app_ios_url"),
      contato: await lerConfig("contato_padrao"),
    },
    avisos: [],
  };

  try {
    const analise = await etapaAnalise(ctx);
    await db.update(pacotes).set({ titulo: analise.nome }).where(eq(pacotes.id, pacoteId));
    const pesquisa = await etapaPesquisa(ctx, analise);
    const c = await etapaCriacao(ctx, analise, pesquisa);
    await db.update(pacotes).set({ titulo: c.titulo }).where(eq(pacotes.id, pacoteId));
    const [site, cartazes] = await Promise.all([etapaSite(ctx, analise), etapaCartazes(ctx, analise, c)]);
    ctx.avisos.push(...cartazes.avisos);
    const videos = await etapaVideos(ctx, c, site.principal);
    ctx.avisos.push(...videos.avisos);
    await db.update(pacotes).set({ etapaAtual: ETAPAS.textos }).where(eq(pacotes.id, pacoteId));
    await etapaTextos(ctx, analise, pesquisa, c);
    await db
      .update(pacotes)
      .set({ status: "pronto", etapaAtual: null, erro: null, concluidoEm: new Date() })
      .where(eq(pacotes.id, pacoteId));
    console.log(`[producao] pacote ${pacoteId} pronto`);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error(`[producao] pacote ${pacoteId} falhou:`, e);
    await db
      .update(pacotes)
      .set({ status: "erro", erro: msg.slice(0, 500) })
      .where(and(eq(pacotes.id, pacoteId)));
  }
}
