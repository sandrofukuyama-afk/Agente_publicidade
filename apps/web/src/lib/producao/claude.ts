import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod";

/** Modelo usado por todos os agentes de texto. */
export const MODELO = "claude-opus-5-5";

/** Preço por milhão de tokens (US$), para estimar o custo de cada chamada. */
const PRECOS: Record<string, { entrada: number; saida: number; cacheLeitura: number; cacheEscrita: number }> = {
  "claude-opus-5-5": { entrada: 4, saida: 20, cacheLeitura: 0.2, cacheEscrita: 5 },
  "claude-opus-5": { entrada: 5, saida: 25, cacheLeitura: 0.5, cacheEscrita: 6.25 },
  "claude-opus-4-8": { entrada: 5, saida: 25, cacheLeitura: 0.5, cacheEscrita: 6.25 },
};

let cliente: Anthropic | null = null;
function anthropic() {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new Error("ANTHROPIC_API_KEY não configurada (veja .env.example)");
  }
  cliente ??= new Anthropic();
  return cliente;
}

export class RecusaDoModelo extends Error {}

/**
 * Chama o Claude e devolve a resposta já validada pelo schema (structured outputs).
 * Usa fallback do servidor: se o modelo recusar, outro modelo tenta na mesma chamada.
 */
export async function chamarClaude<S extends z.ZodType>(opcoes: {
  schema: S;
  sistema: string;
  conteudo: Anthropic.Beta.BetaContentBlockParam[];
  esforco: "low" | "medium" | "high";
}): Promise<{ dados: z.infer<S>; custo: number; modelo: string }> {
  const resposta = await anthropic().beta.messages.parse({
    model: MODELO,
    max_tokens: 16000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system: opcoes.sistema,
    messages: [{ role: "user", content: opcoes.conteudo }],
    output_config: { effort: opcoes.esforco, format: betaZodOutputFormat(opcoes.schema) },
  });

  const u = resposta.usage;
  const p = PRECOS[resposta.model] ?? PRECOS[MODELO];
  const custo =
    ((u.input_tokens ?? 0) * p.entrada +
      (u.output_tokens ?? 0) * p.saida +
      (u.cache_read_input_tokens ?? 0) * p.cacheLeitura +
      (u.cache_creation_input_tokens ?? 0) * p.cacheEscrita) /
    1_000_000;

  if (resposta.stop_reason === "refusal") {
    throw new RecusaDoModelo(
      `O modelo recusou o pedido (${resposta.stop_details?.category ?? "sem categoria"}).`,
    );
  }
  if (resposta.stop_reason === "max_tokens") {
    throw new Error("A resposta ficou grande demais e foi cortada.");
  }
  if (!resposta.parsed_output) {
    throw new Error("A resposta não veio no formato esperado.");
  }
  return { dados: resposta.parsed_output as z.infer<S>, custo, modelo: resposta.model };
}
