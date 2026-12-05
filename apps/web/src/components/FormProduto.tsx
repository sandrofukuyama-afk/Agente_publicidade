"use client";

import { useActionState, useState } from "react";
import { enviarProduto, type EstadoProduto } from "@/lib/acoes-produtos";
import { BUCKET, supabaseNavegador } from "@/lib/supabase/navegador";

type Item = { chave: string; arquivo: File; previa: string };

const estiloCampo =
  "rounded-lg border border-current/20 bg-transparent px-3 py-3 text-base outline-none focus:border-current/60";
const MAX_FOTOS = 10;
const LADO_MAX = 2048;

function Rotulo({ texto, dica, children }: { texto: string; dica?: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className="opacity-80">{texto}</span>
      {children}
      {dica && <span className="text-xs opacity-60">{dica}</span>}
    </label>
  );
}

/** Reduz a foto para no máx. 2048 px (JPEG). Se o navegador não conseguir abrir o formato, envia o original. */
async function prepararFoto(arquivo: File) {
  try {
    const bitmap = await createImageBitmap(arquivo);
    const escala = Math.min(1, LADO_MAX / Math.max(bitmap.width, bitmap.height));
    const largura = Math.round(bitmap.width * escala);
    const altura = Math.round(bitmap.height * escala);
    const canvas = document.createElement("canvas");
    canvas.width = largura;
    canvas.height = altura;
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, largura, altura);
    const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/jpeg", 0.88));
    if (!blob) throw new Error("sem blob");
    return { dados: blob as Blob, mime: "image/jpeg", ext: "jpg", largura, altura };
  } catch {
    const tipos: Record<string, string> = { "image/png": "png", "image/webp": "webp", "image/heic": "heic", "image/heif": "heic" };
    const ext = tipos[arquivo.type] ?? "jpg";
    return { dados: arquivo as Blob, mime: arquivo.type || "image/jpeg", ext, largura: undefined, altura: undefined };
  }
}

export function FormProduto({ marcas }: { marcas: { id: string; nome: string }[] }) {
  const [id] = useState(() => crypto.randomUUID());
  const [itens, setItens] = useState<Item[]>([]);
  const [progresso, setProgresso] = useState<string | null>(null);

  function adicionar(lista: FileList | null) {
    if (!lista) return;
    const novos = [...lista]
      .filter((a) => a.type.startsWith("image/") || a.name.toLowerCase().endsWith(".heic"))
      .map((a) => ({ chave: crypto.randomUUID(), arquivo: a, previa: URL.createObjectURL(a) }));
    setItens((atual) => [...atual, ...novos].slice(0, MAX_FOTOS));
  }

  async function enviar(anterior: EstadoProduto, f: FormData): Promise<EstadoProduto> {
    if (itens.length === 0) return { erro: "Adicione pelo menos uma foto do produto." };
    const supabase = supabaseNavegador();
    const fotos = [];
    for (const [i, item] of itens.entries()) {
      setProgresso(`Enviando foto ${i + 1} de ${itens.length}…`);
      const p = await prepararFoto(item.arquivo);
      const caminho = `produtos/${id}/foto-${i + 1}.${p.ext}`;
      const { error } = await supabase.storage
        .from(BUCKET)
        .upload(caminho, p.dados, { contentType: p.mime, upsert: true });
      if (error) {
        setProgresso(null);
        return { erro: `Falha ao enviar a foto ${i + 1}: ${error.message}` };
      }
      fotos.push({ caminho, mime: p.mime, bytes: p.dados.size, largura: p.largura, altura: p.altura });
    }
    setProgresso("Salvando…");
    f.set("id", id);
    f.set("fotos", JSON.stringify(fotos));
    const r = await enviarProduto(anterior, f);
    setProgresso(null);
    return r;
  }

  const [estado, acao, pendente] = useActionState(enviar, undefined);

  return (
    <form action={acao} className="flex flex-col gap-5">
      <Rotulo texto="Marca *">
        <select name="marcaId" required defaultValue={marcas.length === 1 ? marcas[0].id : ""} className={estiloCampo}>
          <option value="" disabled>Escolha…</option>
          {marcas.map((m) => (
            <option key={m.id} value={m.id}>{m.nome}</option>
          ))}
        </select>
      </Rotulo>

      <div className="flex flex-col gap-2 text-sm">
        <span className="opacity-80">Fotos do produto * <span className="opacity-60">({itens.length}/{MAX_FOTOS})</span></span>
        {itens.length > 0 && (
          <div className="grid grid-cols-3 gap-2">
            {itens.map((it) => (
              <div key={it.chave} className="relative aspect-square overflow-hidden rounded-lg border border-current/15 bg-neutral-100">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={it.previa} alt="" className="h-full w-full object-cover" />
                <button
                  type="button"
                  aria-label="Remover foto"
                  disabled={pendente}
                  onClick={() => setItens(itens.filter((x) => x.chave !== it.chave))}
                  className="absolute right-1 top-1 flex h-7 w-7 items-center justify-center rounded-full bg-black/60 text-white"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        )}
        {itens.length < MAX_FOTOS && (
          <div className="grid grid-cols-2 gap-2">
            <label className="cursor-pointer rounded-lg border border-dashed border-current/30 px-3 py-4 text-center">
              📷 Tirar foto
              <input type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => { adicionar(e.target.files); e.target.value = ""; }} />
            </label>
            <label className="cursor-pointer rounded-lg border border-dashed border-current/30 px-3 py-4 text-center">
              🖼️ Galeria
              <input type="file" accept="image/*,.heic" multiple className="hidden" onChange={(e) => { adicionar(e.target.files); e.target.value = ""; }} />
            </label>
          </div>
        )}
        <span className="text-xs opacity-60">Fotos nítidas, de vários ângulos. O produto nunca é inventado: os anúncios usam estas fotos.</span>
      </div>

      <Rotulo texto="Nome do produto">
        <input name="nome" placeholder="Ex.: Tênis Runner Pro" className={estiloCampo} />
      </Rotulo>

      <Rotulo texto="Descrição *" dica="Conte o que é, para quem é, diferenciais, tamanhos, cores…">
        <textarea name="descricao" required rows={4} className={estiloCampo} />
      </Rotulo>

      <Rotulo texto="Oferta / preço">
        <input name="oferta" placeholder="Ex.: de R$ 199 por R$ 149, ou 3x sem juros" className={estiloCampo} />
      </Rotulo>

      <Rotulo texto="Chamada para ação">
        <input name="chamada" placeholder="Ex.: Peça pelo WhatsApp" className={estiloCampo} />
      </Rotulo>

      <Rotulo texto="Observações para a agência">
        <textarea name="observacao" rows={2} placeholder="Ex.: foco no Dia das Mães, evitar fundo escuro" className={estiloCampo} />
      </Rotulo>

      {estado?.erro && <p className="text-sm text-red-600 dark:text-red-400">{estado.erro}</p>}

      <button disabled={pendente} className="rounded-lg bg-foreground px-4 py-3 font-medium text-background disabled:opacity-50">
        {pendente ? (progresso ?? "Enviando…") : "Enviar para a agência"}
      </button>
    </form>
  );
}
