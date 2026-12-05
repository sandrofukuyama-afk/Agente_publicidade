import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { StatusPacote } from "@/components/StatusPacote";
import { listarProdutos } from "@/lib/produtos";

export const metadata: Metadata = { title: "Produtos · Agente Publicidade" };

export default function Produtos() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-4 py-10">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Produtos</h1>
        <Link href="/" className="text-sm underline opacity-70">Início</Link>
      </header>
      <Link href="/produtos/novo" className="rounded-lg bg-foreground px-4 py-3 text-center font-medium text-background">
        + Enviar produto
      </Link>
      <Suspense fallback={<p className="text-sm opacity-60">Carregando…</p>}>
        <Lista />
      </Suspense>
    </main>
  );
}

async function Lista() {
  const lista = await listarProdutos();
  if (lista.length === 0) return <p className="text-sm opacity-70">Nenhum produto enviado ainda.</p>;
  return (
    <ul className="flex flex-col gap-3">
      {lista.map((p) => (
        <li key={p.id}>
          <Link href={`/produtos/${p.id}`} className="flex items-center gap-3 rounded-lg border border-current/15 p-3">
            <div className="h-14 w-14 shrink-0 overflow-hidden rounded bg-neutral-100">
              {p.capaUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={p.capaUrl} alt="" className="h-full w-full object-cover" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate font-medium">{p.nome ?? p.descricao}</div>
              <div className="flex items-center gap-2 text-xs opacity-70">
                <span className="truncate">{p.marca}</span>
                <StatusPacote status={p.status} />
              </div>
            </div>
            <span className="opacity-40">›</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
