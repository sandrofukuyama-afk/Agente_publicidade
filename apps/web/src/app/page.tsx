import { Suspense } from "react";
import Link from "next/link";
import { NovoPacote } from "@/components/NovoPacote";
import { pacotesRecentes } from "@/lib/pacotes";
import { estadoProdutor } from "@/lib/produtor";
import { exigirDono } from "@/lib/auth";

export default function Inicio() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-4 py-8">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Agente Publicidade</h1>
        <Link href="/conta" className="text-sm underline opacity-70">Conta</Link>
      </header>

      <Suspense fallback={null}>
        <AvisoProdutor />
      </Suspense>

      <NovoPacote />

      <section className="flex flex-col gap-2">
        <h2 className="font-medium">Últimos pacotes</h2>
        <Suspense fallback={<p className="text-sm opacity-60">Carregando…</p>}>
          <Lista />
        </Suspense>
      </section>
    </main>
  );
}

async function AvisoProdutor() {
  await exigirDono();
  const p = await estadoProdutor();
  if (p.online) return null;
  return (
    <p className="rounded-lg border border-amber-500/50 bg-amber-500/10 p-3 text-sm">
      ⚠️ O servidor Zima não responde{p.visto ? ` desde ${new Date(p.visto).toLocaleString("pt-BR", { timeZone: "Asia/Tokyo" })}` : ""}. Os anúncios
      só são criados com ele ligado.
    </p>
  );
}

const ROTULO: Record<string, string> = { na_fila: "Na fila", produzindo: "Produzindo", pronto: "Pronto", erro: "Erro" };
const COR: Record<string, string> = {
  na_fila: "bg-zinc-500/15",
  produzindo: "bg-blue-500/15 text-blue-700 dark:text-blue-300",
  pronto: "bg-green-500/15 text-green-700 dark:text-green-300",
  erro: "bg-red-500/15 text-red-700 dark:text-red-300",
};

async function Lista() {
  const lista = await pacotesRecentes();
  if (!lista.length) return <p className="text-sm opacity-60">Nenhum pacote ainda. Envie as fotos acima.</p>;
  return (
    <ul className="flex flex-col divide-y divide-current/10 rounded-lg border border-current/15">
      {lista.map((p) => (
        <li key={p.id}>
          <Link href={`/pacotes/${p.id}`} className="flex items-center justify-between gap-3 p-3">
            <span className="min-w-0">
              <span className="block truncate font-medium">{p.titulo ?? p.pedido ?? "Produto sem título"}</span>
              <span className="block text-xs opacity-60">
                {p.criadoEm.toLocaleString("pt-BR", { timeZone: "Asia/Tokyo", dateStyle: "short", timeStyle: "short" })}
                {p.status === "produzindo" && p.etapa ? ` · ${p.etapa}` : ""}
              </span>
            </span>
            <span className={`shrink-0 rounded-full px-2 py-1 text-xs ${COR[p.status]}`}>{ROTULO[p.status]}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
