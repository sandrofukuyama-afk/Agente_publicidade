import "server-only";
import crypto from "node:crypto";
import { inArray } from "drizzle-orm";
import { configuracoes, db } from "@agente/db";

export const SECOES = [
  { id: "instagram-facebook", nome: "Instagram e Facebook" },
  { id: "tiktok-reels", nome: "TikTok e Reels" },
  { id: "tv", nome: "TV" },
  { id: "impressao", nome: "Impressão" },
  { id: "site", nome: "Site" },
] as const;

/** Endereço, segredo e último sinal de vida do produtor do Zima (gravados por ele no banco). */
export async function estadoProdutor() {
  const linhas = await db
    .select({ chave: configuracoes.chave, valor: configuracoes.valor })
    .from(configuracoes)
    .where(inArray(configuracoes.chave, ["url_produtor", "segredo_arquivos", "produtor_visto_em"]));
  const m = new Map(linhas.map((l) => [l.chave, l.valor]));
  const visto = m.get("produtor_visto_em");
  const online = !!visto && Date.now() - new Date(visto).getTime() < 2 * 60_000;
  return { url: m.get("url_produtor") ?? null, segredo: m.get("segredo_arquivos") ?? null, online, visto: visto ?? null };
}

function assinar(segredo: string, recurso: string, expira: number) {
  return crypto.createHmac("sha256", segredo).update(`${recurso}:${expira}`).digest("base64url");
}

/** Parâmetros ?e=&s= para um recurso do produtor (pacote/<id> ou enviar/<id>). */
export function assinatura(segredo: string, recurso: string, horas = 12) {
  const e = Math.floor(Date.now() / 1000) + horas * 3600;
  return `e=${e}&s=${assinar(segredo, recurso, e)}`;
}

export type Manifesto = {
  textos: {
    titulo: string;
    preco: string | null;
    instagram: string;
    facebook: string;
    tiktok: string;
    story: string;
    site: string;
    avisos: string[];
  } | null;
  arquivos: string[];
};

/** Lista de arquivos + textos do pacote, lida direto do Zima. */
export async function lerManifesto(pacoteId: string) {
  const p = await estadoProdutor();
  if (!p.url || !p.segredo) return { manifesto: null, links: null };
  const q = assinatura(p.segredo, `pacote/${pacoteId}`);
  try {
    const r = await fetch(`${p.url}/manifesto/${pacoteId}?${q}`, { cache: "no-store", signal: AbortSignal.timeout(10_000) });
    if (!r.ok) return { manifesto: null, links: null };
    const manifesto = (await r.json()) as Manifesto;
    const links = {
      arquivo: (rel: string, baixar = false) => `${p.url}/a/${pacoteId}/${rel.split("/").map(encodeURIComponent).join("/")}?${q}${baixar ? "&baixar=1" : ""}`,
      zip: (secao: string) => `${p.url}/zip/${pacoteId}/${secao}?${q}`,
    };
    return { manifesto, links };
  } catch {
    return { manifesto: null, links: null };
  }
}
