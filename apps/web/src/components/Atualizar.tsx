"use client";

import { useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import { tentarPacoteDeNovo } from "@/lib/acoes-envio";

/** Atualiza a tela a cada 5 s enquanto o pacote está sendo produzido. */
export function Atualizar({ ativo }: { ativo: boolean }) {
  const router = useRouter();
  useEffect(() => {
    if (!ativo) return;
    const t = setInterval(() => router.refresh(), 5000);
    return () => clearInterval(t);
  }, [ativo, router]);
  return null;
}

export function BotaoTentarDeNovo({ pacoteId }: { pacoteId: string }) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  return (
    <button
      disabled={pendente}
      onClick={() => iniciar(async () => { await tentarPacoteDeNovo(pacoteId); router.refresh(); })}
      className="rounded-lg bg-foreground px-4 py-3 font-medium text-background disabled:opacity-50"
    >
      {pendente ? "Aguarde…" : "Tentar de novo"}
    </button>
  );
}
