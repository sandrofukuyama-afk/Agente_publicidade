import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { StatusPacote } from "@/components/StatusPacote";
import { obterProduto } from "@/lib/produtos";

export const metadata: Metadata = { title: "Produto · Agente Publicidade" };

export default function Produto({ params }: PageProps<"/produtos/[id]">) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-4 py-10">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Produto</h1>
        <Link href="/produtos" className="text-sm underline opacity-70">Produtos</Link>
      </header>
      <Suspense fallback={<p className="text-sm opacity-60">Carregando…</p>}>
        <Conteudo params={params} />
      </Suspense>
    </main>
  );
}

function Linha({ rotulo, valor }: { rotulo: string; valor: string | null }) {
  if (!valor) return null;
  return (
    <div>
      <div className="text-xs opacity-60">{rotulo}</div>
      <div className="whitespace-pre-wrap">{valor}</div>
    </div>
  );
}

async function Conteudo({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const p = await obterProduto(id);
  if (!p) notFound();
  const pacote = p.pacotes[0];
  return (
    <div className="flex flex-col gap-5">
      <div>
        <div className="text-lg font-medium">{p.nome ?? "Produto sem nome"}</div>
        <div className="text-sm opacity-70">{p.marca}</div>
      </div>

      {pacote && (
        <div className="flex items-center justify-between rounded-lg border border-current/15 p-3 text-sm">
          <span>Pacote de anúncios</span>
          <span className="flex items-center gap-2">
            <span className="text-xs opacity-60">{pacote.etapaAtual}</span>
            <StatusPacote status={pacote.status} />
          </span>
        </div>
      )}

      <div className="grid grid-cols-3 gap-2">
        {p.fotos.map((f) =>
          f.url ? (
            <a key={f.id} href={f.url} target="_blank" rel="noreferrer" className="aspect-square overflow-hidden rounded-lg bg-neutral-100">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={f.url} alt="" className="h-full w-full object-cover" />
            </a>
          ) : null,
        )}
      </div>

      <div className="flex flex-col gap-3 text-sm">
        <Linha rotulo="Descrição" valor={p.descricao} />
        <Linha rotulo="Oferta" valor={p.oferta} />
        <Linha rotulo="Chamada" valor={p.chamada} />
        <Linha rotulo="Observações" valor={p.observacao} />
      </div>

      <p className="rounded-lg border border-current/15 p-3 text-xs opacity-70">
        A produção automática (análise, estratégia e textos) entra nos próximos passos. Por enquanto o pacote fica na fila.
      </p>
    </div>
  );
}
