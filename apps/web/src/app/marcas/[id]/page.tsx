import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { FormMarca } from "@/components/FormMarca";
import { obterMarca } from "@/lib/marcas";

export const metadata: Metadata = { title: "Editar marca · Agente Publicidade" };

export default function EditarMarca({ params }: PageProps<"/marcas/[id]">) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-4 py-10">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Editar marca</h1>
        <Link href="/marcas" className="text-sm underline opacity-70">Voltar</Link>
      </header>
      <Suspense fallback={<p className="text-sm opacity-60">Carregando…</p>}>
        <Conteudo params={params} />
      </Suspense>
    </main>
  );
}

async function Conteudo({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const m = await obterMarca(id);
  if (!m) notFound();
  return (
    <FormMarca
      marca={{
        id: m.id,
        nome: m.nome,
        cores: m.cores,
        fontes: m.fontes,
        tomDeVoz: m.tomDeVoz,
        publicoAlvo: m.publicoAlvo,
        evitar: m.evitar,
        contato: m.contato,
        logoUrl: m.logoUrl,
      }}
    />
  );
}
