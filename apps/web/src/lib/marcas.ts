import "server-only";
import { connection } from "next/server";
import { asc, eq, inArray } from "drizzle-orm";
import { ativos, db, marcas } from "@agente/db";
import { exigirDono } from "./auth";
import { supabaseServidor } from "./supabase/server";

export const BUCKET = "arquivos";

export type Marca = typeof marcas.$inferSelect;
export type MarcaComLogo = Marca & { logoUrl: string | null };

/** Gera links temporários (1 h) para arquivos privados do Storage. */
async function linksAssinados(caminhos: string[]) {
  if (caminhos.length === 0) return new Map<string, string>();
  const supabase = await supabaseServidor();
  const { data } = await supabase.storage.from(BUCKET).createSignedUrls(caminhos, 3600);
  return new Map((data ?? []).filter((d) => d.signedUrl && d.path).map((d) => [d.path!, d.signedUrl]));
}

async function comLogos(lista: Marca[]): Promise<MarcaComLogo[]> {
  const ids = lista.map((m) => m.logoAtivoId).filter((x): x is string => !!x);
  const logos = ids.length
    ? await db.select({ id: ativos.id, caminho: ativos.caminho }).from(ativos).where(inArray(ativos.id, ids))
    : [];
  const caminhoPorId = new Map(logos.map((l) => [l.id, l.caminho]));
  const links = await linksAssinados(logos.map((l) => l.caminho));
  return lista.map((m) => {
    const caminho = m.logoAtivoId ? caminhoPorId.get(m.logoAtivoId) : undefined;
    return { ...m, logoUrl: caminho ? (links.get(caminho) ?? null) : null };
  });
}

export async function listarMarcas() {
  await connection();
  await exigirDono();
  const lista = await db.select().from(marcas).orderBy(asc(marcas.nome));
  return comLogos(lista);
}

export async function obterMarca(id: string) {
  await connection();
  await exigirDono();
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [m] = await db.select().from(marcas).where(eq(marcas.id, id));
  if (!m) return null;
  const [comLogo] = await comLogos([m]);
  return comLogo;
}
