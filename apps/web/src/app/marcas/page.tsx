import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { listarMarcas } from "@/lib/marcas";

export const metadata: Metadata = { title: "Marcas · Agente Publicidade" };

export default function Marcas() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-4 py-10">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Marcas</h1>
        <Link href="/" className="text-sm underline opacity-70">Início</Link>
      </header>
      <Link href="/marcas/nova" className="rounded-lg bg-foreground px-4 py-3 text-center font-medium text-background">
        + Nova marca
      </Link>
      <Suspense fallback={<p className="text-sm opacity-60">Carregando…</p>}>
        <Lista />
      </Suspense>
    </main>
  );
}

async function Lista() {
  const marcas = await listarMarcas();
  if (marcas.length === 0) {
    return <p className="text-sm opacity-70">Nenhuma marca ainda. Cadastre a primeira para começar.</p>;
  }
  return (
    <ul className="flex flex-col gap-3">
      {marcas.map((m) => (
        <li key={m.id}>
          <Link href={`/marcas/${m.id}`} className="flex items-center gap-3 rounded-lg border border-current/15 p-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded bg-white">
              {m.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={m.logoUrl} alt="" className="max-h-full max-w-full object-contain" />
              ) : (
                <span className="text-lg font-semibold text-neutral-400">{m.nome.slice(0, 1).toUpperCase()}</span>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate font-medium">{m.nome}</div>
              <div className="mt-1 flex gap-1">
                {m.cores.map((c) => (
                  <span key={c} className="h-3 w-3 rounded-full border border-current/20" style={{ background: c }} />
                ))}
              </div>
            </div>
            <span className="opacity-40">›</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
