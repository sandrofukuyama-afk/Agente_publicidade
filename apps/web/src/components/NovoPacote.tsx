"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { confirmarEnvio, prepararEnvio } from "@/lib/acoes-envio";

const MAX_FOTOS = 8;
const LADO = 2400; // reduz no celular antes de enviar (mais rápido no 4G, qualidade de sobra)

/** Reduz e converte para JPEG no próprio celular. */
async function preparar(arquivo: File): Promise<Blob> {
  const bitmap = await createImageBitmap(arquivo, { imageOrientation: "from-image" }).catch(() => null);
  if (!bitmap) return arquivo;
  const escala = Math.min(1, LADO / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * escala);
  canvas.height = Math.round(bitmap.height * escala);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((ok) => canvas.toBlob((b) => ok(b ?? arquivo), "image/jpeg", 0.9));
}

export function NovoPacote() {
  const [fotos, setFotos] = useState<{ arquivo: File; url: string }[]>([]);
  const [pedido, setPedido] = useState("");
  const [situacao, setSituacao] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();
  const router = useRouter();
  const camera = useRef<HTMLInputElement>(null);
  const galeria = useRef<HTMLInputElement>(null);

  function adicionar(lista: FileList | null) {
    if (!lista) return;
    const novas = Array.from(lista)
      .filter((f) => f.type.startsWith("image/"))
      .map((arquivo) => ({ arquivo, url: URL.createObjectURL(arquivo) }));
    setFotos((atual) => [...atual, ...novas].slice(0, MAX_FOTOS));
    setErro(null);
  }

  function remover(i: number) {
    setFotos((atual) => atual.filter((_, j) => j !== i));
  }

  function enviar() {
    if (!fotos.length) return setErro("Adicione pelo menos uma foto.");
    setErro(null);
    iniciar(async () => {
      try {
        setSituacao("Conectando ao servidor…");
        const r = await prepararEnvio();
        if ("erro" in r) {
          setErro(r.erro ?? "Erro");
          setSituacao(null);
          return;
        }
        for (const [i, f] of fotos.entries()) {
          setSituacao(`Enviando foto ${i + 1} de ${fotos.length}…`);
          const corpo = await preparar(f.arquivo);
          const resp = await fetch(`${r.base}/foto-${i + 1}.jpg?${r.query}`, { method: "PUT", body: corpo, headers: { "Content-Type": "image/jpeg" } });
          if (!resp.ok) throw new Error(`O servidor recusou a foto ${i + 1} (${resp.status}).`);
        }
        setSituacao("Colocando na fila…");
        const c = await confirmarEnvio(r.pacoteId, pedido, fotos.length);
        if ("erro" in c) throw new Error(c.erro);
        router.push(`/pacotes/${c.id}`);
      } catch (e) {
        setErro(e instanceof Error ? e.message : "Falha no envio.");
        setSituacao(null);
      }
    });
  }

  return (
    <section className="flex flex-col gap-4">
      <input ref={camera} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => adicionar(e.target.files)} />
      <input ref={galeria} type="file" accept="image/*" multiple className="hidden" onChange={(e) => adicionar(e.target.files)} />

      <div className="grid grid-cols-2 gap-3">
        <button type="button" onClick={() => camera.current?.click()} className="rounded-xl bg-foreground px-4 py-5 text-base font-medium text-background">
          📷 Tirar foto
        </button>
        <button type="button" onClick={() => galeria.current?.click()} className="rounded-xl border border-current/25 px-4 py-5 text-base font-medium">
          🖼️ Escolher fotos
        </button>
      </div>

      {fotos.length > 0 && (
        <ul className="grid grid-cols-4 gap-2">
          {fotos.map((f, i) => (
            <li key={f.url} className="relative aspect-square overflow-hidden rounded-lg border border-current/15">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={f.url} alt={`Foto ${i + 1}`} className="h-full w-full object-cover" />
              <button
                type="button"
                onClick={() => remover(i)}
                aria-label={`Remover foto ${i + 1}`}
                className="absolute right-1 top-1 flex h-7 w-7 items-center justify-center rounded-full bg-black/70 text-sm text-white"
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}

      <label className="flex flex-col gap-1 text-sm">
        <span className="opacity-80">O que deseja sobre o produto? (opcional)</span>
        <textarea
          value={pedido}
          onChange={(e) => setPedido(e.target.value)}
          rows={4}
          placeholder="Ex.: Preço ¥49.500, antes ¥55.000. Black Friday 10% de desconto. Garantia de 3 meses."
          className="rounded-lg border border-current/20 bg-transparent px-3 py-3 text-base outline-none focus:border-current/60"
        />
      </label>

      {erro && <p className="text-sm text-red-600 dark:text-red-400">{erro}</p>}

      <button
        type="button"
        onClick={enviar}
        disabled={enviando || !fotos.length}
        className="rounded-xl bg-blue-600 px-4 py-4 text-lg font-semibold text-white disabled:opacity-50"
      >
        {enviando ? situacao ?? "Enviando…" : "✨ Criar anúncios"}
      </button>
    </section>
  );
}
