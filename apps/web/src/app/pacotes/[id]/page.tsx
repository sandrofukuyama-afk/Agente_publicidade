import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { lerPacote } from "@/lib/pacotes";
import { lerManifesto } from "@/lib/produtor";
import { BotaoCopiar } from "@/components/BotaoCopiar";
import { Atualizar, BotaoTentarDeNovo } from "@/components/Atualizar";

export const metadata: Metadata = { title: "Pacote · Agente Publicidade" };

const ETAPAS = [
  "Na fila",
  "Lendo as fotos",
  "Pesquisando especificações e preços",
  "Escrevendo os textos",
  "Criando post, story e panfleto",
  "Gerando os vídeos",
  "Organizando o pacote",
];

export default function Pagina({ params }: { params: Promise<{ id: string }> }) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-4 py-8">
      <Link href="/" className="text-sm underline opacity-70">← Início</Link>
      <Suspense fallback={<p className="text-sm opacity-60">Carregando…</p>}>
        <Conteudo params={params} />
      </Suspense>
    </main>
  );
}

async function Conteudo({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const p = await lerPacote(id);
  if (!p) notFound();

  if (p.status !== "pronto") {
    const atual = p.etapa === "Recortando o produto para o site" ? "Criando post, story e panfleto" : (p.etapa ?? "Na fila");
    const indice = Math.max(0, ETAPAS.indexOf(atual));
    return (
      <section className="flex flex-col gap-4">
        <Atualizar ativo={p.status !== "erro"} />
        <h1 className="text-xl font-semibold">{p.titulo ?? "Produzindo seu pacote"}</h1>
        {p.pedido && <p className="text-sm opacity-70">“{p.pedido}”</p>}
        {p.status === "erro" ? (
          <div className="flex flex-col gap-3 rounded-lg border border-red-500/40 bg-red-500/10 p-4 text-sm">
            <p>❌ {p.erro ?? "Algo deu errado."}</p>
            <BotaoTentarDeNovo pacoteId={p.id} />
          </div>
        ) : (
          <ol className="flex flex-col gap-2">
            {ETAPAS.map((e, i) => (
              <li key={e} className={`flex items-center gap-3 text-sm ${i > indice ? "opacity-40" : ""}`}>
                <span className="w-5 text-center">{i < indice ? "✅" : i === indice ? "⏳" : "○"}</span>
                {e}
              </li>
            ))}
          </ol>
        )}
        <p className="text-xs opacity-60">Leva de 5 a 15 minutos. Pode fechar esta tela; o pacote continua sendo feito no servidor.</p>
      </section>
    );
  }

  const { manifesto, links } = await lerManifesto(p.id);
  if (!manifesto || !links) {
    return (
      <p className="rounded-lg border border-amber-500/50 bg-amber-500/10 p-4 text-sm">
        O pacote está pronto, mas o servidor Zima não respondeu agora. Verifique se ele está ligado e recarregue a página.
      </p>
    );
  }
  const t = manifesto.textos;
  const tem = (rel: string) => manifesto.arquivos.includes(rel);
  const de = (secao: string) => manifesto.arquivos.filter((a) => a.startsWith(`${secao}/`));

  return (
    <section className="flex flex-col gap-6">
      <header className="flex flex-col gap-3">
        <h1 className="text-xl font-semibold">{t?.titulo ?? p.titulo}</h1>
        <a href={links.zip("tudo")} className="rounded-xl bg-blue-600 px-4 py-4 text-center text-lg font-semibold text-white">
          ⬇️ Baixar tudo
        </a>
        {!!t?.avisos.length && (
          <ul className="rounded-lg border border-amber-500/50 bg-amber-500/10 p-3 text-sm">
            {t.avisos.map((a) => (
              <li key={a}>⚠️ {a}</li>
            ))}
          </ul>
        )}
      </header>

      <Secao titulo="Instagram e Facebook" zip={links.zip("instagram-facebook")}>
        <div className="grid grid-cols-2 gap-3">
          {tem("instagram-facebook/post-4x5.png") && <Imagem src={links.arquivo("instagram-facebook/post-4x5.png")} baixar={links.arquivo("instagram-facebook/post-4x5.png", true)} rotulo="Post 4:5" />}
          {tem("instagram-facebook/story-9x16.png") && <Imagem src={links.arquivo("instagram-facebook/story-9x16.png")} baixar={links.arquivo("instagram-facebook/story-9x16.png", true)} rotulo="Story 9:16" />}
        </div>
        {t && <Texto rotulo="Legenda Instagram" texto={t.instagram} />}
        {t && <Texto rotulo="Legenda Facebook" texto={t.facebook} />}
      </Secao>

      <Secao titulo="TikTok e Reels" zip={links.zip("tiktok-reels")}>
        {tem("tiktok-reels/video-9x16.mp4") && <Video src={links.arquivo("tiktok-reels/video-9x16.mp4")} capa={tem("tiktok-reels/video-9x16-capa.jpg") ? links.arquivo("tiktok-reels/video-9x16-capa.jpg") : undefined} baixar={links.arquivo("tiktok-reels/video-9x16.mp4", true)} vertical />}
        {t && <Texto rotulo="Legenda TikTok/Reels" texto={t.tiktok} />}
      </Secao>

      <Secao titulo="TV" zip={links.zip("tv")}>
        {tem("tv/video-16x9.mp4") && <Video src={links.arquivo("tv/video-16x9.mp4")} capa={tem("tv/video-16x9-capa.jpg") ? links.arquivo("tv/video-16x9-capa.jpg") : undefined} baixar={links.arquivo("tv/video-16x9.mp4", true)} />}
        <p className="text-xs opacity-60">Vídeo Full HD 1920×1080. Copie para um pendrive e reproduza na TV.</p>
      </Secao>

      <Secao titulo="Impressão" zip={links.zip("impressao")}>
        {tem("impressao/previa.jpg") && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={links.arquivo("impressao/previa.jpg")} alt="Panfleto" className="w-full rounded-lg border border-current/15" />
        )}
        <div className="grid grid-cols-2 gap-3">
          {tem("impressao/panfleto-A4.pdf") && <Botao href={links.arquivo("impressao/panfleto-A4.pdf", true)}>PDF A4</Botao>}
          {tem("impressao/panfleto-A3.pdf") && <Botao href={links.arquivo("impressao/panfleto-A3.pdf", true)}>PDF A3</Botao>}
        </div>
      </Secao>

      <Secao titulo="Site" zip={links.zip("site")}>
        <div className="grid grid-cols-3 gap-2">
          {de("site")
            .filter((a) => a.endsWith(".jpg"))
            .map((a) => (
              <a key={a} href={links.arquivo(a, true)} className="block overflow-hidden rounded-lg border border-current/15">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={links.arquivo(a)} alt={a} className="aspect-square w-full object-cover" loading="lazy" />
              </a>
            ))}
        </div>
        {t && <Texto rotulo="Descrição e especificações" texto={t.site} />}
      </Secao>

      <p className="text-xs opacity-50">Custo deste pacote: US$ {p.custo.toFixed(2)}</p>
    </section>
  );
}

function Secao({ titulo, zip, children }: { titulo: string; zip: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3 rounded-xl border border-current/15 p-4">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">{titulo}</h2>
        <a href={zip} className="rounded-md border border-current/20 px-3 py-1 text-xs">⬇️ Baixar</a>
      </div>
      {children}
    </section>
  );
}

function Imagem({ src, baixar, rotulo }: { src: string; baixar: string; rotulo: string }) {
  return (
    <a href={baixar} className="flex flex-col gap-1 text-xs">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={rotulo} className="w-full rounded-lg border border-current/15" loading="lazy" />
      <span className="opacity-70">{rotulo} · tocar para baixar</span>
    </a>
  );
}

function Video({ src, capa, baixar, vertical }: { src: string; capa?: string; baixar: string; vertical?: boolean }) {
  return (
    <div className="flex flex-col gap-2">
      <video src={src} poster={capa} controls playsInline preload="none" className={`w-full rounded-lg bg-black ${vertical ? "mx-auto max-h-[70vh] w-auto" : ""}`} />
      <Botao href={baixar}>Baixar vídeo</Botao>
    </div>
  );
}

function Texto({ rotulo, texto }: { rotulo: string; texto: string }) {
  return (
    <details className="rounded-lg border border-current/10 p-3 text-sm">
      <summary className="flex cursor-pointer items-center justify-between gap-2">
        <span>{rotulo}</span>
        <BotaoCopiar texto={texto} />
      </summary>
      <pre className="mt-2 whitespace-pre-wrap font-sans text-sm opacity-90">{texto}</pre>
    </details>
  );
}

function Botao({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} className="rounded-lg border border-current/20 px-3 py-2 text-center text-sm">
      {children}
    </a>
  );
}

