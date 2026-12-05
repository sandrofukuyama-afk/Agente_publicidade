"use server";

import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { ativos, db, marcas } from "@agente/db";
import { exigirDono } from "./auth";
import { supabaseServidor } from "./supabase/server";
import { BUCKET } from "./arquivos";

export type EstadoMarca = { erro?: string } | undefined;

const texto = (f: FormData, k: string) => {
  const v = String(f.get(k) ?? "").trim();
  return v === "" ? null : v;
};

function lerCores(f: FormData) {
  try {
    const v = JSON.parse(String(f.get("cores") ?? "[]"));
    return Array.isArray(v) ? v.filter((c) => /^#[0-9a-f]{6}$/i.test(c)).slice(0, 8) : [];
  } catch {
    return [];
  }
}

export async function salvarMarca(_: EstadoMarca, f: FormData): Promise<EstadoMarca> {
  await exigirDono();
  const id = texto(f, "id");
  const nome = texto(f, "nome");
  if (!nome) return { erro: "Dê um nome para a marca." };

  const dados = {
    nome,
    cores: lerCores(f),
    fontes: (texto(f, "fontes") ?? "").split(",").map((s) => s.trim()).filter(Boolean).slice(0, 4),
    tomDeVoz: texto(f, "tomDeVoz"),
    publicoAlvo: texto(f, "publicoAlvo"),
    evitar: texto(f, "evitar"),
    contato: Object.fromEntries(
      (["whatsapp", "site", "instagram", "endereco"] as const)
        .map((k) => [k, texto(f, k)] as const)
        .filter(([, v]) => v),
    ),
  };

  // Logo já foi enviada pelo navegador direto ao Storage; aqui só registramos.
  const logoCaminho = texto(f, "logo_caminho");
  if (logoCaminho && !/^marcas\/[0-9a-f-]{36}\/logo\.(png|jpe?g|webp|svg)$/i.test(logoCaminho)) {
    return { erro: "Arquivo de logo inválido." };
  }

  let marcaId = id;
  await db.transaction(async (tx) => {
    if (marcaId) {
      await tx.update(marcas).set(dados).where(eq(marcas.id, marcaId));
    } else {
      const [nova] = await tx.insert(marcas).values(dados).returning({ id: marcas.id });
      marcaId = nova.id;
    }
    if (logoCaminho) {
      const [ativo] = await tx
        .insert(ativos)
        .values({
          tipo: "logo",
          caminho: logoCaminho,
          mime: texto(f, "logo_mime") ?? "image/png",
          bytes: Number(f.get("logo_bytes")) || null,
          marcaId,
        })
        .returning({ id: ativos.id });
      await tx.update(marcas).set({ logoAtivoId: ativo.id }).where(eq(marcas.id, marcaId!));
    }
  });

  redirect("/marcas");
}

export async function apagarMarca(id: string) {
  await exigirDono();
  const logos = await db
    .select({ caminho: ativos.caminho })
    .from(ativos)
    .where(and(eq(ativos.marcaId, id), eq(ativos.tipo, "logo")));
  if (logos.length) {
    const supabase = await supabaseServidor();
    await supabase.storage.from(BUCKET).remove(logos.map((l) => l.caminho));
    await db.delete(ativos).where(and(eq(ativos.marcaId, id), eq(ativos.tipo, "logo")));
  }
  await db.delete(marcas).where(eq(marcas.id, id));
  redirect("/marcas");
}
