import "server-only";
import { redirect } from "next/navigation";
import { supabaseServidor } from "./supabase/server";
import { ehDono } from "./auth-regra";

export async function exigirDono() {
  const supabase = await supabaseServidor();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims || !ehDono(data.claims)) redirect("/entrar");
  return { id: data.claims.sub as string, email: data.claims.email as string | undefined };
}
