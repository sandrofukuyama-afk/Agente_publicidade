import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod";
import { chaveIA } from "./banco";

export const MODELO = "claude-opus-5-5";

const PRECOS: Record<string, { entrada: number; saida: number; cacheLeitura: number; cacheEscrita: number }> = {
  "claude-opus-5-5": { entrada: 4, saida: 20, cacheLeitura: 0.2, cacheEscrita: 5 },
  "claude-opus-5": { entrada: 5, saida: 25, cacheLeitura: 0.5, cacheEscrita: 6.25 },
  "claude-opus-4-8": { entrada: 5, saida: 25, cacheLeitura: 0.5, cacheEscrita: 6.25 },
};
/** Busca na web: US$ 10 por mil buscas. */
const CUSTO_BUSCA = 0.01;

let cliente: { chave: string; api: Anthropic } | null = null;
async function anthropic() {
  const chave = await chaveIA("ANTHROPIC_API_KEY");
  if (!chave) throw new ChaveFaltando("Chave da Anthropic não configurada. Cadastre em Conta → Chaves das IAs.");
  if (cliente?.chave !== chave) cliente = { chave, api: new Anthropic({ apiKey: chave }) };
  return cliente.api;
}

export class ChaveFaltando extends Error {}

function custoDe(r: Anthropic.Beta.BetaMessage) {
  const u = r.usage;
  const p = PRECOS[r.model] ?? PRECOS[MODELO];
  const buscas = u.server_tool_use?.web_search_requests ?? 0;
  return (
    ((u.input_tokens ?? 0) * p.entrada +
      (u.output_tokens ?? 0) * p.saida +
      (u.cache_read_input_tokens ?? 0) * p.cacheLeitura +
      (u.cache_creation_input_tokens ?? 0) * p.cacheEscrita) /
      1_000_000 +
    buscas * CUSTO_BUSCA
  );
}

function conferirParada(r: Anthropic.Beta.BetaMessage) {
  if (r.stop_reason === "refusal") {
    throw new Error(`O modelo recusou o pedido (${r.stop_details?.category ?? "sem categoria"}).`);
  }
  if (r.stop_reason === "max_tokens") throw new Error("A resposta ficou grande demais e foi cortada.");
}

/** Resposta validada por schema (structured outputs), com fallback do servidor em caso de recusa. */
export async function chamarClaude<S extends z.ZodType>(opcoes: {
  schema: S;
  sistema: string;
  conteudo: Anthropic.Beta.BetaContentBlockParam[];
  esforco: "low" | "medium" | "high";
}): Promise<{ dados: z.infer<S>; custo: number }> {
  const api = await anthropic();
  const r = await api.beta.messages.parse({
    model: MODELO,
    max_tokens: 16000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system: opcoes.sistema,
    messages: [{ role: "user", content: opcoes.conteudo }],
    output_config: { effort: opcoes.esforco, format: betaZodOutputFormat(opcoes.schema) },
  });
  conferirParada(r);
  if (!r.parsed_output) throw new Error("A resposta não veio no formato esperado.");
  return { dados: r.parsed_output as z.infer<S>, custo: custoDe(r) };
}

/** Pesquisa na internet com a ferramenta de busca do Claude; devolve um relatório em texto. */
export async function pesquisarNaWeb(opcoes: { sistema: string; pergunta: string; maxBuscas: number }) {
  const api = await anthropic();
  const mensagens: Anthropic.Beta.BetaMessageParam[] = [{ role: "user", content: opcoes.pergunta }];
  let custo = 0;
  let texto = "";
  // pause_turn: a busca pode pausar o turno; reenviamos para continuar (até 4 vezes).
  for (let i = 0; i < 4; i++) {
    const r = await api.beta.messages.create({
      model: MODELO,
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: opcoes.sistema,
      messages: mensagens,
      output_config: { effort: "medium" },
      tools: [{ type: "web_search_20260209", name: "web_search", max_uses: opcoes.maxBuscas }],
    });
    custo += custoDe(r);
    conferirParada(r);
    if (r.stop_reason === "pause_turn") {
      mensagens.push({ role: "assistant", content: r.content });
      continue;
    }
    texto = r.content
      .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
      .map((b) => b.text)
      .join("");
    break;
  }
  return { texto, custo };
}
