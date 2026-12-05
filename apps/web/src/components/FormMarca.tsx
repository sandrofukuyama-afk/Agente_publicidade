"use client";

import { useActionState, useState } from "react";
import { apagarMarca, salvarMarca, type EstadoMarca } from "@/lib/acoes-marcas";
import { BUCKET, supabaseNavegador } from "@/lib/supabase/navegador";

export type MarcaForm = {
  id?: string;
  nome?: string;
  cores?: string[];
  fontes?: string[];
  tomDeVoz?: string | null;
  publicoAlvo?: string | null;
  evitar?: string | null;
  contato?: { whatsapp?: string; site?: string; instagram?: string; endereco?: string };
  logoUrl?: string | null;
};

const TONS = ["Descontraído e próximo", "Profissional e confiável", "Popular, foco em promoção", "Sofisticado e elegante"];
const TIPOS_LOGO: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/svg+xml": "svg" };

const estiloCampo =
  "rounded-lg border border-current/20 bg-transparent px-3 py-3 text-base outline-none focus:border-current/60";

function Rotulo({ texto, children }: { texto: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className="opacity-80">{texto}</span>
      {children}
    </label>
  );
}

export function FormMarca({ marca }: { marca?: MarcaForm }) {
  const [cores, setCores] = useState<string[]>(marca?.cores?.length ? marca.cores : ["#000000"]);
  const [tom, setTom] = useState(marca?.tomDeVoz ?? "");
  const [previa, setPrevia] = useState<string | null>(marca?.logoUrl ?? null);

  async function enviar(anterior: EstadoMarca, f: FormData): Promise<EstadoMarca> {
    const arquivo = f.get("logo_arquivo");
    f.delete("logo_arquivo");
    if (arquivo instanceof File && arquivo.size > 0) {
      const ext = TIPOS_LOGO[arquivo.type];
      if (!ext) return { erro: "A logo precisa ser PNG, JPG, WEBP ou SVG." };
      if (arquivo.size > 10 * 1024 * 1024) return { erro: "Logo muito grande (máx. 10 MB)." };
      const caminho = `marcas/${crypto.randomUUID()}/logo.${ext}`;
      const { error } = await supabaseNavegador()
        .storage.from(BUCKET)
        .upload(caminho, arquivo, { contentType: arquivo.type });
      if (error) return { erro: "Falha ao enviar a logo: " + error.message };
      f.set("logo_caminho", caminho);
      f.set("logo_mime", arquivo.type);
      f.set("logo_bytes", String(arquivo.size));
    }
    return salvarMarca(anterior, f);
  }

  const [estado, acao, pendente] = useActionState(enviar, undefined);

  return (
    <form action={acao} className="flex flex-col gap-5">
      {marca?.id && <input type="hidden" name="id" value={marca.id} />}
      <input type="hidden" name="cores" value={JSON.stringify(cores)} />

      <Rotulo texto="Nome da marca *">
        <input name="nome" required defaultValue={marca?.nome} className={estiloCampo} />
      </Rotulo>

      <div className="flex flex-col gap-2 text-sm">
        <span className="opacity-80">Logo</span>
        <div className="flex items-center gap-3">
          <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-lg border border-current/20 bg-white">
            {previa ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={previa} alt="Logo" className="max-h-full max-w-full object-contain" />
            ) : (
              <span className="text-xs text-neutral-400">sem logo</span>
            )}
          </div>
          <input
            type="file"
            name="logo_arquivo"
            accept="image/png,image/jpeg,image/webp,image/svg+xml"
            className="text-sm"
            onChange={(e) => {
              const a = e.target.files?.[0];
              if (a) setPrevia(URL.createObjectURL(a));
            }}
          />
        </div>
        <span className="text-xs opacity-60">De preferência PNG com fundo transparente.</span>
      </div>

      <div className="flex flex-col gap-2 text-sm">
        <span className="opacity-80">Cores da marca</span>
        <div className="flex flex-wrap items-center gap-3">
          {cores.map((c, i) => (
            <div key={i} className="flex items-center gap-1">
              <input
                type="color"
                value={c}
                aria-label={`Cor ${i + 1}`}
                onChange={(e) => setCores(cores.map((x, j) => (j === i ? e.target.value : x)))}
                className="h-11 w-11 cursor-pointer rounded border border-current/20 bg-transparent"
              />
              {cores.length > 1 && (
                <button
                  type="button"
                  aria-label="Remover cor"
                  onClick={() => setCores(cores.filter((_, j) => j !== i))}
                  className="px-1 opacity-60"
                >
                  ×
                </button>
              )}
            </div>
          ))}
          {cores.length < 8 && (
            <button
              type="button"
              onClick={() => setCores([...cores, "#ffffff"])}
              className="rounded-lg border border-dashed border-current/30 px-3 py-2"
            >
              + cor
            </button>
          )}
        </div>
      </div>

      <Rotulo texto="Fontes (separe por vírgula)">
        <input name="fontes" defaultValue={marca?.fontes?.join(", ")} placeholder="Ex.: Montserrat, Open Sans" className={estiloCampo} />
      </Rotulo>

      <div className="flex flex-col gap-2 text-sm">
        <span className="opacity-80">Tom de voz</span>
        <div className="flex flex-wrap gap-2">
          {TONS.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTom(t)}
              className={`rounded-full border px-3 py-1 text-xs ${tom === t ? "border-current" : "border-current/20 opacity-70"}`}
            >
              {t}
            </button>
          ))}
        </div>
        <textarea name="tomDeVoz" value={tom} onChange={(e) => setTom(e.target.value)} rows={2} placeholder="Como a marca fala com o cliente" className={estiloCampo} />
      </div>

      <Rotulo texto="Público-alvo">
        <textarea name="publicoAlvo" defaultValue={marca?.publicoAlvo ?? ""} rows={2} placeholder="Ex.: mulheres de 25 a 45 anos do bairro" className={estiloCampo} />
      </Rotulo>

      <fieldset className="flex flex-col gap-3 rounded-lg border border-current/15 p-3">
        <legend className="px-1 text-sm opacity-80">Contato (aparece nos anúncios)</legend>
        <Rotulo texto="WhatsApp">
          <input name="whatsapp" type="tel" inputMode="tel" defaultValue={marca?.contato?.whatsapp} placeholder="(11) 99999-9999" className={estiloCampo} />
        </Rotulo>
        <Rotulo texto="Instagram">
          <input name="instagram" defaultValue={marca?.contato?.instagram} placeholder="@loja" className={estiloCampo} />
        </Rotulo>
        <Rotulo texto="Site">
          <input name="site" type="url" inputMode="url" defaultValue={marca?.contato?.site} placeholder="https://" className={estiloCampo} />
        </Rotulo>
        <Rotulo texto="Endereço">
          <input name="endereco" defaultValue={marca?.contato?.endereco} className={estiloCampo} />
        </Rotulo>
      </fieldset>

      <Rotulo texto="O que evitar nos anúncios">
        <textarea name="evitar" defaultValue={marca?.evitar ?? ""} rows={2} placeholder="Ex.: não usar gírias, não citar concorrentes" className={estiloCampo} />
      </Rotulo>

      {estado?.erro && <p className="text-sm text-red-600 dark:text-red-400">{estado.erro}</p>}

      <button disabled={pendente} className="rounded-lg bg-foreground px-4 py-3 font-medium text-background disabled:opacity-50">
        {pendente ? "Salvando…" : "Salvar marca"}
      </button>

      {marca?.id && (
        <button
          type="button"
          disabled={pendente}
          onClick={async () => {
            if (confirm(`Apagar a marca "${marca.nome}"? Os produtos e pacotes dela também serão apagados.`)) {
              await apagarMarca(marca.id!);
            }
          }}
          className="rounded-lg border border-red-500/40 px-4 py-3 text-red-600 dark:text-red-400"
        >
          Apagar marca
        </button>
      )}
    </form>
  );
}
