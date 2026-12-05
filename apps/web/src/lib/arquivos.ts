import "server-only";
import { supabaseServidor } from "./supabase/server";

export const BUCKET = "arquivos";

/** Gera links temporários (1 h) para arquivos privados do Storage. */
export async function linksAssinados(caminhos: string[]) {
  if (caminhos.length === 0) return new Map<string, string>();
  const supabase = await supabaseServidor();
  const { data } = await supabase.storage.from(BUCKET).createSignedUrls(caminhos, 3600);
  return new Map((data ?? []).filter((d) => d.signedUrl && d.path).map((d) => [d.path!, d.signedUrl]));
}
