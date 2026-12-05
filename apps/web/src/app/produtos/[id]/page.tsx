import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AcompanharProducao, BotaoTentarDeNovo } from "@/components/AcompanharProducao";
import { BotaoCopiar } from "@/components/BotaoCopiar";
import { StatusPacote } from "@/components/StatusPacote";
import { obterProduto } from "@/lib/produtos";
import type { Analise, Estrategia } from "@/lib/producao/agentes";

export const metadata: Metadata = { title: "Produto · Agente Publicidade" };
// A produção roda em segundo plano depois das ações desta página.
export const maxDuration = 300;

const ETAPAS = [
  { tipo: "analise", rotulo: "Análise das fotos" },
  { tipo: "estrategia", rotulo: "Estratégia" },
  { tipo: "redacao", rotulo: "Textos" },
  { tipo: "revisao", rotulo: "Revisão" },
];
const REDES: Record<string, string> = { instagram: "Instagram", facebook: "Facebook", tiktok: "TikTok" };
const FORMATOS: Record<string, string> = {
  feed_4x5: "Post no feed",
  story_9x16: "Story",
  video_9x16: "Vídeo",
  texto: "Texto",
};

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

function IconeEtapa({ status }: { status?: string }) {
  if (status === "concluida") return <span className="text-green-600">✓</span>;
  if (status === "executando") return <span className="animate-pulse text-blue-600">●</span>;
  if (status === "falhou") return <span className="text-red-600">✕</span>;
  return <span className="opacity-30">○</span>;
}

async function Conteudo({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const p = await obterProduto(id);
  if (!p) notFound();
  const pacote = p.pacote;
  const emAndamento = pacote?.status === "na_fila" || pacote?.status === "produzindo";
  const analise = p.analise as Analise | null;
  const estrategia = pacote?.estrategia as Estrategia | null;
  const statusPorTipo = new Map(p.tarefas.map((t) => [t.tipo, t]));
  const custo = p.tarefas.reduce((s, t) => s + (t.custo ?? 0), 0);

  const porAngulo = new Map<string, typeof p.pecas>();
  for (const peca of p.pecas) {
    const k = peca.angulo ?? "Geral";
    porAngulo.set(k, [...(porAngulo.get(k) ?? []), peca]);
  }

  return (
    <div className="flex flex-col gap-6">
      {pacote && <AcompanharProducao pacoteId={pacote.id} ativo={emAndamento} />}

      <div className="flex gap-3">
        {p.fotos[0]?.url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={p.fotos[0].url} alt="" className="h-20 w-20 shrink-0 rounded-lg object-cover" />
        )}
        <div className="min-w-0">
          <div className="text-lg font-medium">{p.nome ?? analise?.produto ?? "Produto sem nome"}</div>
          <div className="text-sm opacity-70">{p.marca}</div>
        </div>
      </div>

      {pacote && (
        <section className="flex flex-col gap-3 rounded-lg border border-current/15 p-4">
          <div className="flex items-center justify-between">
            <h2 className="font-medium">Produção</h2>
            <StatusPacote status={pacote.status} />
          </div>
          <ol className="flex flex-col gap-2 text-sm">
            {ETAPAS.map((e) => {
              const t = statusPorTipo.get(e.tipo);
              return (
                <li key={e.tipo} className="flex items-start gap-2">
                  <span className="w-4 text-center">
                    <IconeEtapa status={t?.status} />
                  </span>
                  <span className="flex-1">
                    {e.rotulo}
                    {t?.erro && <span className="block text-xs text-red-600 dark:text-red-400">{t.erro}</span>}
                  </span>
                </li>
              );
            })}
          </ol>
          {pacote.erro && <p className="text-sm text-red-600 dark:text-red-400">{pacote.erro}</p>}
          {pacote.status === "erro" && <BotaoTentarDeNovo pacoteId={pacote.id} />}
          <div className="text-xs opacity-60">
            Custo até agora: US$ {custo.toFixed(2)}
            {emAndamento && " · a tela atualiza sozinha"}
          </div>
        </section>
      )}

      {analise && (
        <details className="rounded-lg border border-current/15 p-4" open={!estrategia}>
          <summary className="cursor-pointer font-medium">Análise do produto</summary>
          <div className="mt-3 flex flex-col gap-3 text-sm">
            <Linha rotulo="Produto" valor={`${analise.produto} (${analise.categoria})`} />
            <Linha rotulo="Benefícios" valor={analise.beneficios.map((b) => `• ${b}`).join("\n")} />
            <Linha rotulo="Público provável" valor={analise.publico_provavel} />
            {analise.alertas.length > 0 && (
              <div className="rounded-md bg-amber-500/10 p-3">
                <div className="text-xs font-medium text-amber-700 dark:text-amber-300">Avisos</div>
                <ul className="mt-1 list-disc pl-4">
                  {analise.alertas.map((a) => <li key={a}>{a}</li>)}
                </ul>
              </div>
            )}
            {analise.fotos.some((f) => f.qualidade === "ruim") && (
              <Linha
                rotulo="Fotos com problema"
                valor={analise.fotos.filter((f) => f.qualidade === "ruim").map((f) => `Foto ${f.numero}: ${f.problema}`).join("\n")}
              />
            )}
          </div>
        </details>
      )}

      {estrategia && (
        <details className="rounded-lg border border-current/15 p-4" open={p.pecas.length === 0}>
          <summary className="cursor-pointer font-medium">Estratégia</summary>
          <div className="mt-3 flex flex-col gap-3 text-sm">
            <Linha rotulo="Conceito" valor={estrategia.conceito} />
            <Linha rotulo="Mensagem central" valor={estrategia.mensagem_central} />
            {estrategia.angulos.map((a, i) => (
              <div key={a.nome} className="rounded-md border border-current/10 p-3">
                <div className="font-medium">Ângulo {i + 1}: {a.nome}</div>
                <div className="mt-1 opacity-80">{a.descricao}</div>
                <div className="mt-1 text-xs opacity-70">Gancho: “{a.gancho}”</div>
              </div>
            ))}
          </div>
        </details>
      )}

      {p.pecas.length > 0 && (
        <section className="flex flex-col gap-4">
          <h2 className="font-medium">Textos prontos ({p.pecas.length})</h2>
          {[...porAngulo.entries()].map(([angulo, lista]) => (
            <div key={angulo} className="flex flex-col gap-3">
              <h3 className="text-sm font-semibold opacity-80">{angulo}</h3>
              {lista.map((peca) => {
                const hashtags = peca.hashtags.map((h) => `#${h}`).join(" ");
                const completo = [peca.legenda, hashtags].filter(Boolean).join("\n\n");
                return (
                  <article key={peca.id} className="flex flex-col gap-2 rounded-lg border border-current/15 p-3 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium">
                        {REDES[peca.rede] ?? peca.rede} · {FORMATOS[peca.formato] ?? peca.formato}
                      </span>
                      <BotaoCopiar texto={completo} rotulo="Copiar legenda" />
                    </div>
                    {peca.titulo && <div className="font-medium">{peca.titulo}</div>}
                    <div className="whitespace-pre-wrap">{peca.legenda}</div>
                    {hashtags && <div className="text-xs text-blue-700 dark:text-blue-300">{hashtags}</div>}
                    {peca.roteiro && (
                      <details className="rounded-md bg-current/5 p-2">
                        <summary className="cursor-pointer text-xs font-medium">Roteiro do vídeo</summary>
                        <div className="mt-2 whitespace-pre-wrap text-xs">{peca.roteiro}</div>
                        <div className="mt-2"><BotaoCopiar texto={peca.roteiro} rotulo="Copiar roteiro" /></div>
                      </details>
                    )}
                  </article>
                );
              })}
            </div>
          ))}
        </section>
      )}

      <details className="rounded-lg border border-current/15 p-4">
        <summary className="cursor-pointer font-medium">O que você enviou</summary>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {p.fotos.map((f) =>
            f.url ? (
              <a key={f.id} href={f.url} target="_blank" rel="noreferrer" className="aspect-square overflow-hidden rounded-lg bg-neutral-100">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={f.url} alt="" className="h-full w-full object-cover" />
              </a>
            ) : null,
          )}
        </div>
        <div className="mt-3 flex flex-col gap-3 text-sm">
          <Linha rotulo="Descrição" valor={p.descricao} />
          <Linha rotulo="Oferta" valor={p.oferta} />
          <Linha rotulo="Chamada" valor={p.chamada} />
          <Linha rotulo="Observações" valor={p.observacao} />
        </div>
      </details>
    </div>
  );
}
