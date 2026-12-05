"use client";

import { useActionState } from "react";
import type { Estado } from "@/lib/acoes-auth";

export function Campo(props: React.InputHTMLAttributes<HTMLInputElement> & { rotulo: string }) {
  const { rotulo, ...resto } = props;
  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className="opacity-80">{rotulo}</span>
      <input
        {...resto}
        required
        className="rounded-lg border border-current/20 bg-transparent px-3 py-3 text-base outline-none focus:border-current/60"
      />
    </label>
  );
}

export function Formulario({
  acao,
  botao,
  children,
}: {
  acao: (e: Estado, f: FormData) => Promise<Estado>;
  botao: string;
  children: React.ReactNode;
}) {
  const [estado, enviar, pendente] = useActionState(acao, undefined);
  return (
    <form action={enviar} className="flex flex-col gap-4">
      {children}
      {estado?.erro && <p className="text-sm text-red-600 dark:text-red-400">{estado.erro}</p>}
      {estado?.ok && <p className="text-sm text-green-700 dark:text-green-400">{estado.ok}</p>}
      <button
        disabled={pendente}
        className="rounded-lg bg-foreground px-4 py-3 font-medium text-background disabled:opacity-50"
      >
        {pendente ? "Aguarde…" : botao}
      </button>
    </form>
  );
}
