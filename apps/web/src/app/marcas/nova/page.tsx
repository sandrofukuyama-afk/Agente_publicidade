import type { Metadata } from "next";
import Link from "next/link";
import { FormMarca } from "@/components/FormMarca";

export const metadata: Metadata = { title: "Nova marca · Agente Publicidade" };

export default function NovaMarca() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-4 py-10">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Nova marca</h1>
        <Link href="/marcas" className="text-sm underline opacity-70">Cancelar</Link>
      </header>
      <FormMarca />
    </main>
  );
}
