"use server";

import { redirect } from "next/navigation";
import { supabaseServidor } from "./supabase/server";
import { exigirDono } from "./auth";
import { ehDono } from "./auth-regra";

export type Estado = { erro?: string; ok?: string } | undefined;

export async function entrar(_: Estado, form: FormData): Promise<Estado> {
  const email = String(form.get("email") ?? "").trim();
  const senha = String(form.get("senha") ?? "");
  if (!email || !senha) return { erro: "Preencha e-mail e senha." };

  const supabase = await supabaseServidor();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password: senha });
  if (error) return { erro: "E-mail ou senha incorretos." };
  if (!ehDono(data.user?.app_metadata as Record<string, unknown> | undefined)) {
    await supabase.auth.signOut();
    return { erro: "Este usuário não tem acesso." };
  }
  redirect("/");
}

export async function sair() {
  const supabase = await supabaseServidor();
  await supabase.auth.signOut();
  redirect("/entrar");
}

export async function trocarSenha(_: Estado, form: FormData): Promise<Estado> {
  await exigirDono();
  const nova = String(form.get("nova") ?? "");
  const repetir = String(form.get("repetir") ?? "");
  if (nova.length < 10) return { erro: "Use pelo menos 10 caracteres." };
  if (nova !== repetir) return { erro: "As senhas não conferem." };

  const supabase = await supabaseServidor();
  const { error } = await supabase.auth.updateUser({ password: nova });
  if (error) return { erro: "Não foi possível trocar a senha: " + error.message };
  return { ok: "Senha trocada." };
}
