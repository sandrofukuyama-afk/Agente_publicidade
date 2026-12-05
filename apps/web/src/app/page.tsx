import { Suspense } from "react";
import Link from "next/link";
import { resumoGeral } from "@/lib/dados";

export default function Inicio() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-4 py-10">
      <header>
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-semibold">Agente Publicidade</h1>
          <Link href="/conta" className="text-sm underline opacity-70">Conta</Link>
        </div>
        <p className="text-sm opacity-70">
          Envie as fotos do produto e uma descrição. O resto é com a gente.
        </p>
      </header>

      <Suspense fallback={<p className="text-sm opacity-60">Carregando…</p>}>
        <Resumo />
      </Suspense>

      <nav className="flex flex-col gap-3">
        <Link href="/produtos/novo" className="rounded-lg bg-foreground px-4 py-4 text-center font-medium text-background">
          📷 Enviar produto
        </Link>
        <Link href="/produtos" className="rounded-lg border border-current/15 p-4 font-medium">
          Produtos <span className="text-sm font-normal opacity-60">— enviados e andamento dos pacotes</span>
        </Link>
        <Link href="/marcas" className="rounded-lg border border-current/15 p-4 font-medium">
          Marcas <span className="text-sm font-normal opacity-60">— cadastro de logo, cores e tom de voz</span>
        </Link>
      </nav>

      <p className="rounded-lg border border-current/15 p-4 text-sm opacity-70">
        Fase 1 em construção: a produção automática dos anúncios vem nos próximos passos.
      </p>
    </main>
  );
}

async function Resumo() {
  const r = await resumoGeral();
  const itens = [
    { rotulo: "Marcas", valor: r.marcas },
    { rotulo: "Produtos", valor: r.produtos },
    { rotulo: "Pacotes", valor: r.pacotes },
  ];
  return (
    <section className="grid grid-cols-3 gap-3">
      {itens.map((i) => (
        <div key={i.rotulo} className="rounded-lg border border-current/15 p-3 text-center">
          <div className="text-2xl font-semibold tabular-nums">{i.valor}</div>
          <div className="text-xs opacity-70">{i.rotulo}</div>
        </div>
      ))}
    </section>
  );
}
