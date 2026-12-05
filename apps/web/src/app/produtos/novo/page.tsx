import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { FormProduto } from "@/components/FormProduto";
import { opcoesMarcas } from "@/lib/marcas";

export const metadata: Metadata = { title: "Enviar produto · Agente Publicidade" };
// A produção começa em segundo plano logo após o envio.
export const maxDuration = 300;

export default function NovoProduto() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-4 py-10">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Enviar produto</h1>
        <Link href="/" className="text-sm underline opacity-70">Cancelar</Link>
      </header>
      <Suspense fallback={<p className="text-sm opacity-60">Carregando…</p>}>
        <Conteudo />
      </Suspense>
    </main>
  );
}

async function Conteudo() {
  const marcas = await opcoesMarcas();
  if (marcas.length === 0) {
    return (
      <div className="flex flex-col gap-3 rounded-lg border border-current/15 p-4 text-sm">
        <p>Antes de enviar um produto, cadastre a marca dele.</p>
        <Link href="/marcas/nova" className="rounded-lg bg-foreground px-4 py-3 text-center font-medium text-background">
          Cadastrar marca
        </Link>
      </div>
    );
  }
  return <FormProduto marcas={marcas} />;
}
