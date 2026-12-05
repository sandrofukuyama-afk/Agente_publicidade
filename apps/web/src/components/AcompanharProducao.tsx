"use client";

import { useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import { continuarProducao, tentarDeNovo } from "@/lib/acoes-producao";

/** Enquanto o pacote está em produção, atualiza a tela e retoma a produção se ela parar no meio. */
export function AcompanharProducao({ pacoteId, ativo }: { pacoteId: string; ativo: boolean }) {
  const router = useRouter();
  useEffect(() => {
    if (!ativo) return;
    continuarProducao(pacoteId);
    const atualizar = setInterval(() => router.refresh(), 4000);
    const retomar = setInterval(() => continuarProducao(pacoteId), 45000);
    return () => {
      clearInterval(atualizar);
      clearInterval(retomar);
    };
  }, [ativo, pacoteId, router]);
  return null;
}

export function BotaoTentarDeNovo({ pacoteId }: { pacoteId: string }) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  return (
    <button
      disabled={pendente}
      onClick={() =>
        iniciar(async () => {
          await tentarDeNovo(pacoteId);
          router.refresh();
        })
      }
      className="rounded-lg bg-foreground px-4 py-3 font-medium text-background disabled:opacity-50"
    >
      {pendente ? "Reiniciando…" : "Tentar de novo"}
    </button>
  );
}
