const ROTULOS: Record<string, { texto: string; cor: string }> = {
  na_fila: { texto: "Na fila", cor: "bg-amber-500/15 text-amber-700 dark:text-amber-300" },
  produzindo: { texto: "Produzindo", cor: "bg-blue-500/15 text-blue-700 dark:text-blue-300" },
  pronto: { texto: "Pronto", cor: "bg-green-500/15 text-green-700 dark:text-green-300" },
  erro: { texto: "Erro", cor: "bg-red-500/15 text-red-700 dark:text-red-300" },
};

export function StatusPacote({ status }: { status: string | null }) {
  if (!status) return null;
  const r = ROTULOS[status] ?? { texto: status, cor: "bg-current/10" };
  return <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${r.cor}`}>{r.texto}</span>;
}
