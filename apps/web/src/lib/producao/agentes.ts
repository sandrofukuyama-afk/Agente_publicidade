import "server-only";
import type Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { chamarClaude } from "./claude";

/* ---------- Dados de entrada comuns ---------- */

export type Briefing = {
  marca: {
    nome: string;
    tomDeVoz: string | null;
    publicoAlvo: string | null;
    evitar: string | null;
    contato: { whatsapp?: string; site?: string; instagram?: string; endereco?: string };
  };
  produto: {
    nome: string | null;
    descricao: string;
    oferta: string | null;
    chamada: string | null;
    observacao: string | null;
  };
};

const REGRAS_GERAIS = `Você trabalha numa agência de publicidade brasileira que cria anúncios para Instagram, Facebook e TikTok.
Escreva sempre em português do Brasil.
Regras que nunca podem ser quebradas:
- Nunca invente características do produto. Use só o que está nas fotos e no briefing.
- Preço, condições de pagamento e promoções: use exatamente o que está no campo "oferta". Se não houver oferta, não cite preço nem desconto.
- Contato (WhatsApp, site, Instagram, endereço): use só os dados da marca. Não invente contato.
- Respeite o tom de voz da marca e a lista do que evitar.
- Não faça promessas que a marca não pode garantir (ex.: "o melhor do Brasil", resultados de saúde).`;

function textoBriefing(b: Briefing) {
  const contato = Object.entries(b.marca.contato)
    .filter(([, v]) => v)
    .map(([k, v]) => `${k}: ${v}`)
    .join("; ");
  return `MARCA
Nome: ${b.marca.nome}
Tom de voz: ${b.marca.tomDeVoz ?? "não informado"}
Público-alvo: ${b.marca.publicoAlvo ?? "não informado"}
Evitar: ${b.marca.evitar ?? "nada informado"}
Contato: ${contato || "não informado"}

PRODUTO
Nome: ${b.produto.nome ?? "não informado"}
Descrição do cliente: ${b.produto.descricao}
Oferta: ${b.produto.oferta ?? "nenhuma"}
Chamada para ação desejada: ${b.produto.chamada ?? "não informada"}
Observações: ${b.produto.observacao ?? "nenhuma"}`;
}

/* ---------- 1. Analista ---------- */

export const SchemaAnalise = z.object({
  produto: z.string().describe("O que é o produto, em uma frase"),
  categoria: z.string(),
  descricao_visual: z.string().describe("Como o produto aparece nas fotos: formato, cores, materiais, detalhes visíveis"),
  beneficios: z.array(z.string()).describe("Benefícios reais, baseados nas fotos e na descrição"),
  diferenciais: z.array(z.string()),
  publico_provavel: z.string(),
  fotos: z.array(
    z.object({
      numero: z.number().int().describe("Número da foto, começando em 1"),
      qualidade: z.enum(["boa", "aceitavel", "ruim"]),
      problema: z.string().nullable().describe("Ex.: escura, borrada, cortada. null se estiver boa"),
      melhor_uso: z.string().describe("Ex.: foto principal, detalhe, uso em carrossel"),
    }),
  ),
  alertas: z.array(z.string()).describe("Avisos para o dono: informação que falta, foto ruim, divergência entre foto e descrição"),
});
export type Analise = z.infer<typeof SchemaAnalise>;

export async function analista(b: Briefing, fotos: string[]) {
  const imagens: Anthropic.Beta.BetaContentBlockParam[] = fotos.flatMap((url, i) => [
    { type: "text" as const, text: `Foto ${i + 1}:` },
    { type: "image" as const, source: { type: "url" as const, url } },
  ]);
  return chamarClaude({
    schema: SchemaAnalise,
    esforco: "medium",
    sistema: `${REGRAS_GERAIS}

Seu papel: ANALISTA. Olhe as fotos e leia o briefing. Identifique o produto, os benefícios e o público provável.
Avalie cada foto (nitidez, luz, enquadramento) e avise se alguma estiver ruim para anúncio.
Se a descrição do cliente disser algo que as fotos contradizem, coloque em "alertas".`,
    conteudo: [...imagens, { type: "text", text: textoBriefing(b) }],
  });
}

/* ---------- 2. Estrategista ---------- */

export const SchemaEstrategia = z.object({
  conceito: z.string().describe("A grande ideia da campanha, em uma frase"),
  mensagem_central: z.string(),
  angulos: z
    .array(
      z.object({
        nome: z.string().describe("Nome curto do ângulo, ex.: Praticidade"),
        descricao: z.string(),
        gancho: z.string().describe("Frase de abertura que prende a atenção nos primeiros segundos"),
        publico: z.string().describe("Para quem este ângulo fala"),
      }),
    )
    .describe("Exatamente 3 ângulos de venda diferentes entre si"),
  cuidados: z.array(z.string()).describe("O que não fazer nesta campanha"),
});
export type Estrategia = z.infer<typeof SchemaEstrategia>;

export async function estrategista(b: Briefing, analise: Analise) {
  return chamarClaude({
    schema: SchemaEstrategia,
    esforco: "medium",
    sistema: `${REGRAS_GERAIS}

Seu papel: ESTRATEGISTA. A partir do briefing e da análise do produto, crie o conceito da campanha
e exatamente 3 ângulos de venda bem diferentes entre si (ex.: emoção, praticidade, preço/oportunidade, status, prova social).
Cada ângulo precisa de um gancho forte para os primeiros 3 segundos de um vídeo ou a primeira linha de uma legenda.`,
    conteudo: [
      { type: "text", text: textoBriefing(b) },
      { type: "text", text: `ANÁLISE DO PRODUTO (feita pelo Analista)\n${JSON.stringify(analise, null, 2)}` },
    ],
  });
}

/* ---------- 3. Redator e 4. Revisor ---------- */

const SchemaPeca = z.object({
  rede: z.enum(["instagram", "facebook", "tiktok"]),
  formato: z.enum(["feed_4x5", "story_9x16", "video_9x16", "texto"]),
  angulo: z.string().describe("Nome do ângulo usado (igual ao da estratégia)"),
  titulo: z.string().describe("Título curto para a arte ou primeira linha"),
  legenda: z.string().describe("Texto pronto para colar na publicação, com quebras de linha e emojis com moderação"),
  hashtags: z.array(z.string()).describe("Sem o símbolo #; de 5 a 12 para Instagram/TikTok, até 5 para Facebook"),
  roteiro: z
    .string()
    .nullable()
    .describe("Só para vídeo: roteiro cena a cena com tempo, imagem e fala/texto na tela. null nos outros formatos"),
});

export const SchemaPecas = z.object({ pecas: z.array(SchemaPeca) });
export type Peca = z.infer<typeof SchemaPeca>;

const PLANO_DE_PECAS = `Para CADA um dos 3 ângulos, escreva 4 peças (12 no total):
1. Instagram, formato feed_4x5: legenda completa para post no feed.
2. Instagram, formato story_9x16: texto curto para story (até 3 linhas) + chamada.
3. Facebook, formato feed_4x5: legenda adaptada ao público do Facebook (um pouco mais explicativa).
4. TikTok, formato video_9x16: roteiro de vídeo de 15 a 30 segundos (gancho nos 3 primeiros segundos, cenas usando as fotos reais do produto, texto na tela, fala) + legenda curta.
Toda peça termina com a chamada para ação e o contato da marca quando houver.`;

export async function redator(b: Briefing, analise: Analise, estrategia: Estrategia) {
  return chamarClaude({
    schema: SchemaPecas,
    esforco: "high",
    sistema: `${REGRAS_GERAIS}

Seu papel: REDATOR. Escreva os textos dos anúncios seguindo a estratégia.
${PLANO_DE_PECAS}`,
    conteudo: [
      { type: "text", text: textoBriefing(b) },
      { type: "text", text: `ANÁLISE DO PRODUTO\n${JSON.stringify(analise, null, 2)}` },
      { type: "text", text: `ESTRATÉGIA\n${JSON.stringify(estrategia, null, 2)}` },
    ],
  });
}

export const SchemaRevisao = z.object({
  pecas: z.array(SchemaPeca).describe("Todas as peças, já corrigidas"),
  correcoes: z.array(z.string()).describe("O que foi corrigido e por quê"),
});

export async function revisor(b: Briefing, analise: Analise, pecas: Peca[]) {
  return chamarClaude({
    schema: SchemaRevisao,
    esforco: "medium",
    sistema: `${REGRAS_GERAIS}

Seu papel: REVISOR. Confira cada peça e devolva TODAS corrigidas, na mesma ordem.
Verifique: ortografia e gramática; fidelidade ao produto (nada inventado); preço e oferta exatamente como no briefing;
contato correto; tom de voz e lista do que evitar; tamanho adequado a cada formato;
regras de anúncio das plataformas (sem promessas enganosas, sem antes/depois de saúde, sem linguagem discriminatória).
Se uma peça estiver boa, devolva igual. Liste em "correcoes" o que mudou.`,
    conteudo: [
      { type: "text", text: textoBriefing(b) },
      { type: "text", text: `ANÁLISE DO PRODUTO\n${JSON.stringify(analise, null, 2)}` },
      { type: "text", text: `PEÇAS PARA REVISAR\n${JSON.stringify(pecas, null, 2)}` },
    ],
  });
}
