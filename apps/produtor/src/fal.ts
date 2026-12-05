import { createFalClient, type FalClient } from "@fal-ai/client";
import { chaveIA } from "./banco";
import { ChaveFaltando } from "./claude";

export const MODELO_RECORTE = "fal-ai/birefnet/v2";
export const MODELO_VIDEO = "kling/v4/image-to-video";

let cliente: { chave: string; fal: FalClient } | null = null;
export async function fal() {
  const chave = await chaveIA("FAL_KEY");
  if (!chave) throw new ChaveFaltando("Chave da fal.ai não configurada. Cadastre em Conta → Chaves das IAs.");
  if (cliente?.chave !== chave) cliente = { chave, fal: createFalClient({ credentials: chave }) };
  return cliente.fal;
}

/** Envia um arquivo local para o armazenamento temporário da fal.ai e devolve a URL. */
export async function subirParaFal(dados: Buffer, nome: string, tipo: string) {
  const f = await fal();
  return f.storage.upload(new File([new Uint8Array(dados)], nome, { type: tipo }));
}

export async function baixar(url: string) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`Falha ao baixar ${url}: ${r.status}`);
  return Buffer.from(await r.arrayBuffer());
}
