import { Suspense } from "react";
import { resumoGeral } from "@/lib/dados";

export default function Inicio() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-4 py-10">
      <header>
        <h1 className="text-2xl font-semibold">Agente Publicidade</h1>
        <p className="text-sm opacity-70">
          Envie as fotos do produto e uma descrição. O resto é com a gente.
        </p>
      </header>

      <Suspense fallback={<p className="text-sm opacity-60">Carregando…</p>}>
        <Resumo />
      </Suspense>

      <p className="rounded-lg border border-current/15 p-4 text-sm opacity-70">
        Fase 1 em construção: login, marcas e envio de produto vêm nos próximos passos.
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
