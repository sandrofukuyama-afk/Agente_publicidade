import type { Metadata } from "next";
import Link from "next/link";
import { sair, trocarSenha } from "@/lib/acoes-auth";
import { Suspense } from "react";
import { Campo, Formulario } from "@/components/Formulario";
import { chavesSalvas, salvarChave, trazerChavesDaVercel } from "@/lib/acoes-chaves";

async function SituacaoChaves() {
  const salvas = await chavesSalvas();
  return (
    <ul className="text-sm">
      {["ANTHROPIC_API_KEY", "FAL_KEY"].map((k) => (
        <li key={k}>
          {salvas.has(k) ? "✅" : "⚠️"} {k} {salvas.has(k) ? "salva" : "não salva"}
        </li>
      ))}
    </ul>
  );
}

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

      <section className="flex flex-col gap-3">
        <h2 className="font-medium">Chaves das IAs</h2>
        <Suspense fallback={<p className="text-sm opacity-60">Verificando…</p>}>
          <SituacaoChaves />
        </Suspense>
        <Formulario acao={trazerChavesDaVercel} botao="Trazer chaves da Vercel">
          <p className="text-sm opacity-70">Copia as chaves cadastradas na Vercel para o servidor Zima usar.</p>
        </Formulario>
        <details className="text-sm">
          <summary className="cursor-pointer opacity-80">Ou colar uma chave</summary>
          <div className="mt-3">
            <Formulario acao={salvarChave} botao="Salvar chave">
              <label className="flex flex-col gap-1 text-sm">
                <span className="opacity-80">Qual chave</span>
                <select name="chave" className="rounded-lg border border-current/20 bg-transparent px-3 py-3 text-base">
                  <option value="FAL_KEY">fal.ai (FAL_KEY)</option>
                  <option value="ANTHROPIC_API_KEY">Claude (ANTHROPIC_API_KEY)</option>
                </select>
              </label>
              <Campo rotulo="Valor (não aparece depois de salvo)" name="valor" type="password" autoComplete="off" />
            </Formulario>
          </div>
        </details>
      </section>

      <form action={sair}>
        <button className="w-full rounded-lg border border-current/20 px-4 py-3">Sair</button>
      </form>
    </main>
  );
}
