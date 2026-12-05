import fs from "node:fs";
import path from "node:path";
import satori from "satori";
import sharp from "sharp";
import { PDFDocument } from "pdf-lib";
import { PASTA_FONTES } from "./config";
import type { Criacao } from "./agentes";

/* ---------- Base: fontes, elementos e renderização ---------- */

const fonte = (arq: string) => fs.readFileSync(path.join(PASTA_FONTES, arq));
let fontes: Parameters<typeof satori>[1]["fonts"] | null = null;
function carregarFontes() {
  fontes ??= [
    { name: "Noto", data: fonte("NotoSansJP-400.ttf"), weight: 400, style: "normal" },
    { name: "Noto", data: fonte("NotoSansJP-700.ttf"), weight: 700, style: "normal" },
    { name: "Noto", data: fonte("NotoSansJP-900.ttf"), weight: 900, style: "normal" },
    { name: "Dela", data: fonte("DelaGothicOne-400.ttf"), weight: 400, style: "normal" },
  ];
  return fontes;
}

export type Estilo = Record<string, string | number>;
export type No = { type: string; props: { style?: Estilo; children?: unknown; src?: string; width?: number; height?: number } };
type Filho = No | string | null | false | undefined;

/** Cria um elemento para o satori (equivalente a JSX, sem precisar de React). */
export function h(type: string, style: Estilo, ...filhos: Filho[]): No {
  const lista = filhos.filter((f): f is No | string => !!f);
  return { type, props: { style: { display: "flex", boxSizing: "border-box", ...style }, children: lista.length === 1 ? lista[0] : lista } };
}
export function img(src: string, style: Estilo): No {
  return { type: "img", props: { src, style } };
}

export async function renderizar(no: No, largura: number, altura: number) {
  const svg = await satori(no as never, { width: largura, height: altura, fonts: carregarFontes() });
  return sharp(Buffer.from(svg), { density: 72 }).png({ compressionLevel: 8 }).toBuffer();
}

export const dataUri = (buf: Buffer, tipo = "image/png") => `data:${tipo};base64,${buf.toString("base64")}`;

/** Estrela de preço (estilo チラシ) em SVG. */
function estrela(cor: string, borda: string, pontas = 18) {
  const pts: string[] = [];
  for (let i = 0; i < pontas * 2; i++) {
    const r = i % 2 === 0 ? 50 : 41;
    const a = (Math.PI * i) / pontas - Math.PI / 2;
    pts.push(`${(50 + r * Math.cos(a)).toFixed(2)},${(50 + r * Math.sin(a)).toFixed(2)}`);
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><polygon points="${pts.join(" ")}" fill="${cor}" stroke="${borda}" stroke-width="1.5"/></svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
}

/** Tamanho de fonte que cabe: diminui conforme o texto cresce. */
export function caber(texto: string, base: number, porLetra: number, minimo: number) {
  return Math.max(minimo, Math.round(base - Math.max(0, texto.length - 8) * porLetra));
}

/** Fonte para caber numa largura (Dela é larga: ~0.95 em por letra). */
export function largo(texto: string, largura: number, maximo: number) {
  return Math.min(maximo, Math.floor(largura / (Math.max(texto.length, 1) * 0.95)));
}

const COR = { amarelo: "#FFE600", vermelho: "#E60012", preto: "#111111", branco: "#FFFFFF", creme: "#FFF8D9" };

/* ---------- Selo de preço ---------- */

function seloPreco(c: Criacao, tamanho: number): No | null {
  if (!c.preco) return null;
  return h(
    "div",
    { position: "relative", width: tamanho, height: tamanho, alignItems: "center", justifyContent: "center" },
    img(estrela(COR.vermelho, COR.amarelo), { position: "absolute", top: 0, left: 0, width: tamanho, height: tamanho }),
    h(
      "div",
      { position: "absolute", top: 0, left: 0, width: tamanho, height: tamanho, flexDirection: "column", alignItems: "center", justifyContent: "center", color: COR.branco },
      c.desconto ? h("div", { fontFamily: "Dela", fontSize: tamanho * 0.11, color: COR.amarelo }, c.desconto) : null,
      c.preco_antigo
        ? h("div", { fontFamily: "Noto", fontWeight: 700, fontSize: tamanho * 0.08, textDecoration: "line-through", opacity: 0.85 }, c.preco_antigo)
        : null,
      h("div", { fontFamily: "Dela", fontSize: largo(c.preco, tamanho * 0.66, tamanho * 0.2), textAlign: "center", lineHeight: 1.05 }, c.preco),
    ),
  );
}

/* ---------- Instagram / Facebook ---------- */

function arteSocial(c: Criacao, produto: Buffer, largura: number, altura: number) {
  const vertical = altura / largura > 1.5;
  const tituloTam = caber(c.titulo, vertical ? 112 : 96, 3, 56);
  return h(
    "div",
    { width: largura, height: altura, flexDirection: "column", backgroundColor: COR.creme, fontFamily: "Noto" },
    // Faixa do título
    h(
      "div",
      {
        flexDirection: "column",
        backgroundColor: COR.vermelho,
        color: COR.branco,
        padding: vertical ? "120px 64px 44px" : "48px 56px 36px",
        gap: 10,
      },
      h("div", { fontFamily: "Dela", fontSize: tituloTam, lineHeight: 1.1 }, c.titulo),
      h("div", { fontSize: vertical ? 44 : 38, fontWeight: 700, color: COR.amarelo }, c.subtitulo),
    ),
    // Produto e preço
    h(
      "div",
      { flex: 1, position: "relative", alignItems: "center", justifyContent: "center", padding: 40 },
      img(dataUri(produto), { maxWidth: largura * 0.8, maxHeight: altura * (vertical ? 0.48 : 0.5), objectFit: "contain" }),
      c.preco
        ? h("div", { position: "absolute", right: 24, bottom: 16 }, seloPreco(c, vertical ? 380 : 330))
        : null,
    ),
    // Destaques
    h(
      "div",
      { flexWrap: "wrap", gap: 14, padding: "0 48px 28px", justifyContent: "center" },
      ...c.destaques.slice(0, vertical ? 4 : 3).map((d) =>
        h(
          "div",
          { backgroundColor: COR.preto, color: COR.amarelo, fontWeight: 700, fontSize: vertical ? 38 : 32, padding: "10px 22px", borderRadius: 40 },
          `✓ ${d}`,
        ),
      ),
    ),
    // Rodapé
    h(
      "div",
      {
        backgroundColor: COR.amarelo,
        color: COR.preto,
        padding: vertical ? "34px 48px 110px" : "26px 48px",
        alignItems: "center",
        justifyContent: "center",
        fontWeight: 900,
        fontSize: vertical ? 46 : 40,
        textAlign: "center",
      },
      c.contato ? `${c.chamada} · ${c.contato}` : c.chamada,
    ),
  );
}

export async function gerarPost(c: Criacao, produto: Buffer) {
  return renderizar(arteSocial(c, produto, 1080, 1350), 1080, 1350);
}
export async function gerarStory(c: Criacao, produto: Buffer) {
  return renderizar(arteSocial(c, produto, 1080, 1920), 1080, 1920);
}

/* ---------- Panfleto (estilo チラシ japonês) ---------- */

function artePanfleto(c: Criacao, produto: Buffer, extras: Buffer[]) {
  const L = 2480;
  const A = 3508;
  const p = c.panfleto;
  const specs = c.site.especificacoes.slice(0, 6);
  return h(
    "div",
    { width: L, height: A, flexDirection: "column", backgroundColor: COR.amarelo, fontFamily: "Noto", color: COR.preto },
    // Cabeçalho
    h(
      "div",
      { flexDirection: "column", backgroundColor: COR.vermelho, color: COR.branco, padding: "90px 120px 80px", gap: 20 },
      h(
        "div",
        { gap: 24 },
        ...p.urgencia.slice(0, 3).map((u) =>
          h("div", { backgroundColor: COR.amarelo, color: COR.vermelho, fontWeight: 900, fontSize: 64, padding: "12px 36px", borderRadius: 16 }, u),
        ),
      ),
      h("div", { fontFamily: "Dela", fontSize: caber(p.manchete, 300, 9, 170), lineHeight: 1.05 }, p.manchete),
      h("div", { fontSize: 96, fontWeight: 900, color: COR.amarelo }, p.submanchete),
    ),
    // Produto + preço
    h(
      "div",
      { position: "relative", height: 1500, alignItems: "center", justifyContent: "center", backgroundColor: COR.branco, margin: "60px 100px 0", borderRadius: 60, border: `14px solid ${COR.preto}` },
      img(dataUri(produto), { maxWidth: 1700, maxHeight: 1280, objectFit: "contain" }),
      c.preco ? h("div", { position: "absolute", right: -60, bottom: -90 }, seloPreco(c, 980)) : null,
      h(
        "div",
        { position: "absolute", left: 50, top: 50, backgroundColor: COR.vermelho, color: COR.branco, fontFamily: "Dela", fontSize: 92, padding: "18px 44px", borderRadius: 20 },
        c.titulo,
      ),
    ),
    // Fotos extras (até 3)
    extras.length
      ? h(
          "div",
          { gap: 40, padding: "120px 100px 0", justifyContent: "flex-start" },
          ...extras.slice(0, 3).map((e) =>
            h(
              "div",
              { width: 420, height: 420, backgroundColor: COR.branco, borderRadius: 30, border: `8px solid ${COR.preto}`, alignItems: "center", justifyContent: "center" },
              img(dataUri(e), { maxWidth: 380, maxHeight: 380, objectFit: "contain" }),
            ),
          ),
        )
      : null,
    // Destaques e especificações
    h(
      "div",
      { padding: extras.length ? "60px 100px 0" : "160px 100px 0", gap: 60 },
      h(
        "div",
        { flexDirection: "column", gap: 26, flex: 1 },
        ...c.destaques.slice(0, 5).map((d, i) =>
          h(
            "div",
            { alignItems: "center", gap: 26 },
            h("div", { width: 96, height: 96, borderRadius: 48, backgroundColor: COR.vermelho, color: COR.branco, fontFamily: "Dela", fontSize: 58, alignItems: "center", justifyContent: "center" }, String(i + 1)),
            h("div", { fontSize: 72, fontWeight: 900 }, d),
          ),
        ),
      ),
      specs.length
        ? h(
            "div",
            { flexDirection: "column", width: 900, backgroundColor: COR.branco, borderRadius: 30, border: `8px solid ${COR.preto}`, padding: 36, gap: 14 },
            h("div", { fontFamily: "Dela", fontSize: 54, color: COR.vermelho }, "Especificações"),
            ...specs.map((s) =>
              h(
                "div",
                { justifyContent: "space-between", gap: 20, fontSize: 40, borderBottom: "3px dashed #999", paddingBottom: 10 },
                h("div", { fontWeight: 700 }, s.nome),
                h("div", { textAlign: "right", maxWidth: 480 }, s.valor),
              ),
            ),
          )
        : null,
    ),
    h("div", { flex: 1 }),
    // Rodapé
    h(
      "div",
      { flexDirection: "column", backgroundColor: COR.preto, color: COR.branco, padding: "60px 100px", gap: 16, alignItems: "center" },
      h("div", { fontFamily: "Dela", fontSize: 110, color: COR.amarelo, textAlign: "center" }, c.contato ? c.contato : c.chamada),
      h("div", { fontSize: 52, fontWeight: 700, textAlign: "center" }, p.rodape),
    ),
  );
}

export async function gerarPanfleto(c: Criacao, produto: Buffer, extras: Buffer[]) {
  const png = await renderizar(artePanfleto(c, produto, extras), 2480, 3508);
  const pdf = async (largura: number, altura: number) => {
    const doc = await PDFDocument.create();
    doc.setTitle(c.panfleto.manchete);
    const imagem = await doc.embedPng(png);
    const pagina = doc.addPage([largura, altura]);
    pagina.drawImage(imagem, { x: 0, y: 0, width: largura, height: altura });
    return Buffer.from(await doc.save());
  };
  return {
    png,
    a4: await pdf(595.28, 841.89),
    a3: await pdf(841.89, 1190.55),
    previa: await sharp(png).resize(1240).jpeg({ quality: 85 }).toBuffer(),
  };
}

/* ---------- Quadros iniciais dos vídeos (sem texto: o texto entra na montagem) ---------- */

export async function gerarQuadro(produto: Buffer, largura: number, altura: number) {
  const no = h(
    "div",
    {
      width: largura,
      height: altura,
      alignItems: "center",
      justifyContent: "center",
      backgroundImage: "radial-gradient(circle at 50% 45%, #ffffff 0%, #f3efe6 45%, #d9d2c3 100%)",
    },
    img(dataUri(produto), { maxWidth: largura * 0.72, maxHeight: altura * 0.62, objectFit: "contain" }),
  );
  const png = await renderizar(no, largura, altura);
  return sharp(png).jpeg({ quality: 93 }).toBuffer();
}

/* ---------- Camada de texto dos vídeos (PNG transparente sobreposto pelo ffmpeg) ---------- */

/** Título no topo, selo de preço e faixa de contato embaixo. O fundo fica transparente. */
export async function gerarSobreposicao(c: Criacao, largura: number, altura: number) {
  const vertical = altura > largura;
  const base = Math.min(largura, altura);
  const tituloTam = Math.min(caber(c.titulo, base * 0.1, base * 0.003, base * 0.05), largo(c.titulo, largura * 0.9, 999) * 1.15);
  const rodape = c.contato ? `${c.chamada} · ${c.contato}` : c.chamada;
  const no = h(
    "div",
    { width: largura, height: altura, flexDirection: "column", justifyContent: "space-between", fontFamily: "Noto" },
    h(
      "div",
      {
        flexDirection: "column",
        backgroundColor: COR.vermelho,
        color: COR.branco,
        padding: vertical ? "70px 50px 34px" : "30px 60px",
      },
      h("div", { fontFamily: "Dela", fontSize: tituloTam, lineHeight: 1.1 }, c.titulo),
      c.video.texto_tela
        ? h("div", { color: COR.amarelo, fontWeight: 900, fontSize: base * (vertical ? 0.05 : 0.045), marginTop: 8 }, c.video.texto_tela)
        : null,
    ),
    h(
      "div",
      { flexDirection: "column", alignItems: "flex-end" },
      c.preco ? h("div", { marginRight: vertical ? 20 : 50, marginBottom: vertical ? 10 : -20 }, seloPreco(c, base * (vertical ? 0.42 : 0.36))) : null,
      h(
        "div",
        {
          width: largura,
          backgroundColor: COR.amarelo,
          color: COR.preto,
          justifyContent: "center",
          textAlign: "center",
          fontWeight: 900,
          fontSize: Math.min(base * 0.045, (largura * 0.92) / (rodape.length * 0.62)),
          padding: vertical ? "30px 40px 130px" : "22px 40px",
        },
        rodape,
      ),
    ),
  );
  return renderizar(no, largura, altura);
}
