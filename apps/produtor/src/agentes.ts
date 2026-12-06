import type Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { chamarClaude, pesquisarNaWeb } from "./claude";

const REGRAS = `Você trabalha numa agência de publicidade que cria anúncios para redes sociais, TV, panfletos e sites.
Regras que nunca podem ser quebradas:
- Nunca invente características do produto. Use só o que está nas fotos, no pedido do cliente e na pesquisa.
- Preço, desconto e condições: use EXATAMENTE o que o cliente escreveu no pedido. Se ele não escreveu, deixe vazio (null). Nunca use preço da pesquisa como preço de venda. Contato: o do pedido; se não houver, o contato padrão da loja, copiado exatamente.
- Não prometa o que o anunciante não pode garantir.
- Idioma dos anúncios: português do Brasil, a não ser que o pedido peça outro idioma.`;

/* ---------- 1. Análise das fotos ---------- */

export const SchemaAnalise = z.object({
  nome: z.string().describe("Nome comercial do produto, como apareceria num anúncio"),
  fabricante: z.string().nullable(),
  modelo: z.string().nullable().describe("Modelo/código se estiver visível ou for identificável com segurança"),
  categoria: z.string(),
  descricao: z.string().describe("2 a 4 frases descrevendo o produto"),
  caracteristicas_visiveis: z.array(z.string()),
  estado_aparente: z.string().describe("novo, seminovo, usado em bom estado... pelo que dá para ver"),
  ano_estimado: z.string().nullable().describe("Ano ou faixa de anos de fabricação, se der para estimar com segurança"),
  termos_de_busca: z.array(z.string()).describe("2 a 4 buscas para achar especificações e preços deste produto"),
  melhor_foto: z.number().int().describe("Número da foto (1, 2...) que melhor mostra o produto inteiro"),
  fotos: z.array(
    z.object({
      numero: z.number().int(),
      qualidade: z.enum(["boa", "aceitavel", "ruim"]),
      problema: z.string().nullable(),
    }),
  ),
  alertas: z.array(z.string()).describe("Avisos para o dono: foto ruim, produto não identificado, etc."),
});
export type Analise = z.infer<typeof SchemaAnalise>;

export async function analisar(fotos: { base64: string; mime: string }[], pedido: string | null) {
  const imagens: Anthropic.Beta.BetaContentBlockParam[] = fotos.flatMap((f, i) => [
    { type: "text" as const, text: `Foto ${i + 1}:` },
    {
      type: "image" as const,
      source: { type: "base64" as const, media_type: f.mime as "image/jpeg", data: f.base64 },
    },
  ]);
  return chamarClaude({
    schema: SchemaAnalise,
    esforco: "medium",
    sistema: `${REGRAS}

Seu papel: ANALISTA. Olhe as fotos com atenção (etiquetas, logotipos, placas de modelo, textos) e identifique o produto.
Se não tiver certeza do modelo ou do ano, deixe null e diga em "alertas".`,
    conteudo: [...imagens, { type: "text", text: `Pedido do cliente: ${pedido || "(nada escrito)"}` }],
  });
}

/* ---------- 2. Pesquisa na internet ---------- */

export const SchemaPesquisa = z.object({
  especificacoes: z.array(z.object({ nome: z.string(), valor: z.string() })),
  ano_fabricacao: z.string().nullable(),
  precos_novo: z.array(z.object({ loja: z.string(), preco: z.string(), url: z.string().nullable() })),
  precos_usado: z.array(z.object({ loja: z.string(), preco: z.string(), url: z.string().nullable() })),
  faixa_novo: z.string().nullable().describe("Ex.: ¥45.000 a ¥52.000"),
  faixa_usado: z.string().nullable(),
  resumo: z.string(),
  confianca: z.enum(["alta", "media", "baixa"]).describe("Quão certo é que a pesquisa achou o produto certo"),
});
export type Pesquisa = z.infer<typeof SchemaPesquisa>;

export async function pesquisar(analise: Analise, pedido: string | null) {
  const relatorio = await pesquisarNaWeb({
    maxBuscas: 6,
    sistema: `Você é um pesquisador de produtos. Pesquise na internet especificações técnicas, ano de fabricação
e preços atuais do produto (novo e usado). Prefira fontes confiáveis: site do fabricante, grandes lojas, sites de usados.
Mercado e moeda: use o país/moeda indicados no pedido; se não houver indicação, pesquise no Japão (preços em ienes, ¥).
Escreva um relatório objetivo com as especificações, o ano, cada preço encontrado com a loja e o link.`,
    pergunta: `Produto identificado nas fotos:
${JSON.stringify({ nome: analise.nome, fabricante: analise.fabricante, modelo: analise.modelo, categoria: analise.categoria, ano_estimado: analise.ano_estimado, buscas_sugeridas: analise.termos_de_busca }, null, 2)}

Pedido do cliente: ${pedido || "(nada escrito)"}`,
  });
  const estruturado = await chamarClaude({
    schema: SchemaPesquisa,
    esforco: "low",
    sistema: "Converta o relatório de pesquisa no formato pedido, sem acrescentar nada que não esteja nele.",
    conteudo: [{ type: "text", text: relatorio.texto || "Nenhum resultado encontrado." }],
  });
  return { dados: estruturado.dados, custo: relatorio.custo + estruturado.custo };
}

/* ---------- 3. Criação dos textos ---------- */

const Rede = z.object({ legenda: z.string(), hashtags: z.array(z.string()).describe("sem o #") });

export const SchemaCriacao = z.object({
  titulo: z.string().describe("Título curto e forte, até 6 palavras"),
  subtitulo: z.string().describe("Uma linha complementando o título"),
  preco: z.string().nullable().describe("Preço de venda exatamente como no pedido, formatado. null se não houver"),
  preco_antigo: z.string().nullable().describe("Preço 'de' (riscado) se o pedido indicar"),
  desconto: z.string().nullable().describe("Ex.: '30% OFF' — só se o pedido indicar"),
  selos: z.array(z.string()).describe("Selos curtos só com o que o pedido garante (ex.: 'Garantia 3 meses', 'Entrega grátis')"),
  destaques: z.array(z.string()).describe("3 a 5 vantagens curtas (até 5 palavras cada)"),
  chamada: z.string().describe("Chamada para ação curta"),
  contato: z.string().nullable().describe("Contato exatamente como no pedido; se o pedido não tiver, o CONTATO PADRÃO DA LOJA exatamente. null só se não houver nenhum"),
  instagram: Rede,
  facebook: Rede,
  tiktok: Rede,
  story_texto: z.string().describe("Até 2 linhas para o story"),
  video: z.object({
    movimento_em_ingles: z
      .string()
      .describe("Prompt EM INGLÊS para animar a foto: movimento de câmera/luz/fundo. O produto não pode mudar."),
    texto_tela: z.string().describe("Frase curta que aparece no vídeo (até 6 palavras)"),
  }),
  panfleto: z.object({
    manchete: z.string().describe("Manchete chamativa em estilo panfleto japonês (チラシ), até 5 palavras"),
    submanchete: z.string(),
    urgencia: z.array(z.string()).describe("2 a 3 frases curtas de urgência (ex.: 'Só esta semana', 'Estoque limitado') — sem inventar prazo que o pedido não deu"),
    rodape: z.string().describe("Linha de rodapé com contato/condições do pedido"),
  }),
  estilo: z
    .enum(["neon", "japones"])
    .describe("Visual das artes: 'neon' (padrão, azul escuro com brilho, estilo loja de eletrônicos) ou 'japones' (チラシ amarelo/vermelho) só se o pedido pedir estilo japonês/panfleto japonês"),
  cartoes: z
    .array(
      z.object({
        rotulo: z.string().describe("Etiqueta curtíssima, até 4 letras (ex.: CPU, RAM, SSD, GPU, TELA, BAT)"),
        valor: z.string().describe("Valor grande e curto (ex.: '16 GB', '256 GB', 'GTX 1650', '15,6\"')"),
        detalhe: z.string().nullable().describe("Complemento curto (ex.: 'DDR4', 'Alta velocidade'). null se não houver"),
      }),
    )
    .describe("2 a 4 especificações mais vendedoras, só com dados confirmados na análise ou pesquisa"),
  site: z.object({
    titulo: z.string(),
    descricao: z.string().describe("Descrição para página de produto, 2 a 3 parágrafos"),
    especificacoes: z.array(z.object({ nome: z.string(), valor: z.string() })),
    ano_fabricacao: z.string().nullable(),
    referencia_precos: z.string().nullable().describe("Resumo dos preços encontrados na internet (novo e usado), citando que são referência"),
  }),
});
export type Criacao = z.infer<typeof SchemaCriacao>;

export async function criar(
  analise: Analise,
  pesquisa: Pesquisa | null,
  pedido: string | null,
  loja: { nome: string | null; contatoPadrao: string | null; site?: string | null; appUrl?: string | null } = { nome: null, contatoPadrao: null },
) {
  return chamarClaude({
    schema: SchemaCriacao,
    esforco: "high",
    sistema: `${REGRAS}

Seu papel: DIRETOR DE CRIAÇÃO E REDATOR. Crie todos os textos da campanha a partir da análise, da pesquisa e do pedido.
- Instagram: legenda envolvente com quebras de linha e poucos emojis, 8 a 12 hashtags.
- Facebook: um pouco mais explicativa, até 5 hashtags.
- TikTok/Reels: legenda curta e direta, 5 a 8 hashtags.
- Panfleto: frases curtas, muito impacto, números grandes (estilo de loja de eletrônicos; チラシ japonês se o pedido pedir). A manchete vira o selo grande do topo (ex.: "BLACK FRIDAY", "OFERTA DA SEMANA") — use a campanha do pedido se houver.
- Site: tom informativo, especificações da pesquisa (só as confirmadas).`,
    conteudo: [
      { type: "text", text: `PEDIDO DO CLIENTE: ${pedido || "(nada escrito)"}` },
      {
        type: "text",
        text: `LOJA: ${loja.nome ?? "(sem nome)"}\nCONTATO PADRÃO DA LOJA (use em "contato", rodapé e legendas sempre que o pedido não trouxer outro contato; copie exatamente): ${loja.contatoPadrao ?? "(nenhum)"}\nSITE DA LOJA (cite no fim das legendas e no rodapé): ${loja.site ?? "(nenhum)"}\nAPP NA APPLE (mencione nas legendas: "Baixe nosso app na App Store"; o link vai como QR code nas artes): ${loja.appUrl ?? "(nenhum)"}`,
      },
      { type: "text", text: `ANÁLISE DAS FOTOS:\n${JSON.stringify(analise, null, 2)}` },
      { type: "text", text: `PESQUISA NA INTERNET:\n${pesquisa ? JSON.stringify(pesquisa, null, 2) : "(sem resultados)"}` },
    ],
  });
}
