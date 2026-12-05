import type { Metadata } from "next";
import { entrar } from "@/lib/acoes-auth";
import { Campo, Formulario } from "@/components/Formulario";

export const metadata: Metadata = { title: "Entrar · Agente Publicidade" };

export default function Entrar() {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-8 px-4 py-10">
      <header>
        <h1 className="text-2xl font-semibold">Agente Publicidade</h1>
        <p className="text-sm opacity-70">Entre para continuar.</p>
      </header>
      <Formulario acao={entrar} botao="Entrar">
        <Campo rotulo="E-mail" name="email" type="email" autoComplete="email" inputMode="email" />
        <Campo rotulo="Senha" name="senha" type="password" autoComplete="current-password" />
      </Formulario>
    </main>
  );
}
