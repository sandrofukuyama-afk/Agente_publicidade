import type { Metadata } from "next";
import Link from "next/link";
import { sair, trocarSenha } from "@/lib/acoes-auth";
import { Campo, Formulario } from "@/components/Formulario";

export const metadata: Metadata = { title: "Conta · Agente Publicidade" };

export default function Conta() {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col gap-8 px-4 py-10">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Conta</h1>
        <Link href="/" className="text-sm underline opacity-70">Voltar</Link>
      </header>

      <section className="flex flex-col gap-3">
        <h2 className="font-medium">Trocar senha</h2>
        <Formulario acao={trocarSenha} botao="Salvar nova senha">
          <Campo rotulo="Nova senha" name="nova" type="password" autoComplete="new-password" minLength={10} />
          <Campo rotulo="Repita a nova senha" name="repetir" type="password" autoComplete="new-password" minLength={10} />
        </Formulario>
      </section>

      <form action={sair}>
        <button className="w-full rounded-lg border border-current/20 px-4 py-3">Sair</button>
      </form>
    </main>
  );
}
