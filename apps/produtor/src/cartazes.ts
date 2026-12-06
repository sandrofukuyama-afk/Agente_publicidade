/**
 * Cartazes por IA (post 4:5, story 9:16, panfleto A4/A3).
 * Design: Nano Banana 2.1 (fal.ai). Letras: referência fixa feita no GPT Image (pasta referencias/),
 * enviada como 2ª imagem só para copiar a tipografia. Escolha do usuário em 2026-12-06.
 * Todo cartaz é conferido pelo Claude (preço, contato, textos) e refeito se vier errado.
 */
import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { z } from "zod";
import { PDFDocument } from "pdf-lib";
import QRCode from "qrcode";
import { RAIZ_PRODUTOR } from "./config";
import { fal, subirParaFal, baixar } from "./fal";
import { chamarClaude } from "./claude";
import type { Criacao } from "./agentes";

export const MODELO_CARTAZ = "google/nano-banana-2.1/edit";
/** US$ por cartaz 2K com 2 imagens de entrada (página da fal.ai). */
export const CUSTO_CARTAZ = 0.065;

export type FormatoCartaz = "post" | "story" | "panfleto";
const PROPORCAO: Record<FormatoCartaz, "4:5" | "9:16" | "3:4"> = { post: "4:5", story: "9:16", panfleto: "3:4" };
const DESCRICAO: Record<FormatoCartaz, string> = {
  post: "vertical 4:5 Instagram/Facebook feed post",
  story: "vertical 9:16 Instagram/TikTok story (keep the top 12% and bottom 18% free of important text)",
  panfleto: "vertical printed store flyer",
};

/* ---------- Referências de tipografia (enviadas uma vez por execução do produtor) ---------- */

const refs = new Map<string, string>();
async function referencia(formato: FormatoCartaz) {
  const nome = formato === "panfleto" ? "tipografia-panfleto.jpg" : "tipografia-post.jpg";
  if (!refs.has(nome)) {
    const dados = await fs.readFile(path.join(RAIZ_PRODUTOR, "referencias", nome));
    refs.set(nome, await subirParaFal(dados, nome, "image/jpeg"));
  }
  return refs.get(nome)!;
}

/* ---------- Textos que devem aparecer, exatamente ---------- */

/** Dados fixos da loja (configuracoes no banco). */
export type Loja = { nome: string | null; site: string | null; appUrl: string | null };

function textosDoCartaz(c: Criacao, formato: FormatoCartaz, loja: Loja) {
  const t: { onde: string; texto: string }[] = [];
  if (loja.nome) t.push({ onde: "top left corner, SMALL discreet white store signature (about 1/3 the size of the product name)", texto: loja.nome.toUpperCase() });
  t.push({ onde: "MAIN HEADLINE, top left: the BIGGEST text on the poster, huge bold condensed italic white letters with blue glow", texto: c.titulo });
  t.push({ onde: "top right tilted badge, black on white/yellow with red border", texto: c.panfleto.manchete.toUpperCase() });
  if (c.desconto) t.push({ onde: "red ribbon under the badge, yellow text", texto: c.desconto.toUpperCase() });
  const cartoes = c.cartoes.slice(0, 4);
  for (const k of cartoes) t.push({ onde: "neon spec card (right column), value in yellow", texto: `${k.rotulo} ${k.valor}${k.detalhe ? ` ${k.detalhe}` : ""}` });
  if (formato === "panfleto") for (const d of c.destaques.slice(0, 3)) t.push({ onde: "checklist with yellow check icons", texto: d });
  if (c.preco) {
    if (c.preco_antigo) t.push({ onde: "price box, small and crossed out", texto: `DE ${c.preco_antigo}` });
    t.push({ onde: "price box, red tag", texto: "POR APENAS" });
    t.push({ onde: "price box, HUGE red price", texto: c.preco });
  }
  t.push({ onde: "bottom yellow bar, big", texto: c.contato ? `${c.contato}` : c.chamada });
  if (loja.site) t.push({ onde: "bottom yellow bar, second line, smaller", texto: loja.site });
  if (loja.appUrl) t.push({ onde: "small label right above the empty QR square", texto: "BAIXE O APP" });
  return t;
}

function montarPrompt(c: Criacao, formato: FormatoCartaz, loja: Loja) {
  const linhas = textosDoCartaz(c, formato, loja).map((x) => `- ${x.onde}: "${x.texto}"`).join("\n");
  const qr = loja.appUrl
    ? `\nQR SPACE: in the bottom-left area, just above the yellow bar, leave ONE EMPTY PLAIN PURE-WHITE SQUARE with slightly rounded corners, about ${formato === "story" ? 22 : 18}% of the poster width, completely blank inside (no pattern, no QR, no icon, no text) — a real QR code will be printed there later. Nothing may overlap it.`
    : "";
  return `Create a ${DESCRICAO[formato]} advertising the product in IMAGE 1.
STYLE: eye-catching electronics store promo flyer. Deep blue background with glowing neon light rays, bright blue neon frames, sparkles, high contrast, glossy 3D lettering, Black Friday sale energy.
PRODUCT: use the EXACT product from IMAGE 1, unchanged (same model, color, details, screen content, labels, proportions). Remove its original background and place it large and well lit. Never redraw, replace or "improve" the product.
EXACT TEXT (spell every word and number exactly as written, keep accents, no other text):
${linhas}
HIERARCHY: the product name is the main headline (biggest text), then the price, then the campaign badge. The store name is small.
No logos of other brands, no watermarks, no extra prices or phone numbers.${qr}
REFERENCES: IMAGE 1 = the product photo. IMAGE 2 = ONLY a typography reference: copy its font style (heavy bold condensed italic lettering, outlines, drop shadows) and price lettering. Do NOT copy its layout, background or product.`;
}

/* ---------- Conferência pelo Claude ---------- */

const SchemaConferencia = z.object({
  textos_corretos: z.boolean().describe("true só se TODOS os textos esperados aparecem exatamente iguais (números, ¥, acentos)"),
  produto_preservado: z.boolean().describe("true se o produto parece o mesmo da foto original (sem peças/telas/cores trocadas)"),
  problemas: z.array(z.string()).describe("Lista curta do que está errado, vazia se nada"),
});

async function conferir(cartaz: Buffer, original: Buffer, esperados: string[]) {
  const b64 = async (b: Buffer, lado: number) =>
    (await sharp(b).resize(lado, lado, { fit: "inside" }).jpeg({ quality: 85 }).toBuffer()).toString("base64");
  return chamarClaude({
    schema: SchemaConferencia,
    esforco: "low",
    sistema:
      "Você confere cartazes de anúncio gerados por IA. Leia TODO o texto do cartaz com atenção, letra por letra e número por número, e compare com a lista esperada. Compare o produto do cartaz com a foto original.",
    conteudo: [
      { type: "text", text: "Foto original do produto:" },
      { type: "image", source: { type: "base64", media_type: "image/jpeg", data: await b64(original, 768) } },
      { type: "text", text: "Cartaz gerado:" },
      { type: "image", source: { type: "base64", media_type: "image/jpeg", data: await b64(cartaz, 1568) } },
      { type: "text", text: `(Ignore o QR code: ele é colado depois, por código.)\nTextos que precisam aparecer exatamente assim:\n${esperados.map((e) => `- ${e}`).join("\n")}` },
    ],
  });
}

/* ---------- QR code de verdade (a IA só reserva o espaço) ---------- */

/**
 * Procura, na metade de baixo, o maior bloco branco quase quadrado (o espaço reservado).
 * Trabalha numa cópia reduzida (400 px) e devolve a caixa na escala original.
 */
async function acharEspacoBranco(imagem: Buffer) {
  const meta = await sharp(imagem).metadata();
  const W0 = meta.width ?? 0;
  const H0 = meta.height ?? 0;
  const w = 400;
  const h = Math.round((H0 / W0) * w);
  const { data } = await sharp(imagem).resize(w, h).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const branco = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const [r, g, b] = [data[i * 3], data[i * 3 + 1], data[i * 3 + 2]];
    branco[i] = r > 228 && g > 228 && b > 228 && Math.max(r, g, b) - Math.min(r, g, b) < 22 ? 1 : 0;
  }
  const visto = new Uint8Array(w * h);
  let melhor: { x0: number; y0: number; x1: number; y1: number; area: number } | null = null;
  const fila = new Int32Array(w * h);
  for (let y = Math.floor(h * 0.45); y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i0 = y * w + x;
      if (!branco[i0] || visto[i0]) continue;
      let ini = 0;
      let fim = 0;
      fila[fim++] = i0;
      visto[i0] = 1;
      let x0 = x, x1 = x, y0 = y, y1 = y, area = 0;
      while (ini < fim) {
        const i = fila[ini++];
        const px = i % w;
        const py = (i / w) | 0;
        area++;
        if (px < x0) x0 = px;
        if (px > x1) x1 = px;
        if (py < y0) y0 = py;
        if (py > y1) y1 = py;
        for (const j of [i - 1, i + 1, i - w, i + w]) {
          if (j < 0 || j >= w * h || visto[j] || !branco[j]) continue;
          if ((j === i - 1 && px === 0) || (j === i + 1 && px === w - 1)) continue;
          visto[j] = 1;
          fila[fim++] = j;
        }
      }
      const bw = x1 - x0 + 1;
      const bh = y1 - y0 + 1;
      const quadrado = bw / bh > 0.75 && bw / bh < 1.33;
      const cheio = area / (bw * bh) > 0.8;
      const tamanho = bw > w * 0.09 && bw < w * 0.4;
      if (quadrado && cheio && tamanho && (!melhor || area > melhor.area)) melhor = { x0, y0, x1, y1, area };
    }
  }
  if (!melhor) return null;
  const k = W0 / w;
  return { left: Math.round(melhor.x0 * k), top: Math.round(melhor.y0 * k), width: Math.round((melhor.x1 - melhor.x0 + 1) * k), height: Math.round((melhor.y1 - melhor.y0 + 1) * k) };
}

async function qrPng(url: string, lado: number) {
  return QRCode.toBuffer(url, { type: "png", width: lado, margin: 1, errorCorrectionLevel: "M", color: { dark: "#0a1a6bff", light: "#ffffffff" } });
}

/** Cola o QR no espaço branco. Se não achar, devolve achou=false (para tentar de novo ou usar o selo). */
async function colocarQr(imagem: Buffer, url: string) {
  const caixa = await acharEspacoBranco(imagem);
  if (!caixa) return { imagem, achou: false };
  const lado = Math.floor(Math.min(caixa.width, caixa.height) * 0.9);
  const qr = await qrPng(url, lado);
  const final = await sharp(imagem)
    .composite([{ input: qr, left: caixa.left + Math.floor((caixa.width - lado) / 2), top: caixa.top + Math.floor((caixa.height - lado) / 2) }])
    .png()
    .toBuffer();
  return { imagem: final, achou: true };
}

/** Reserva: selo branco com "BAIXE O APP" e o QR no canto de baixo à esquerda. */
async function seloQr(imagem: Buffer, url: string) {
  const meta = await sharp(imagem).metadata();
  const W = meta.width ?? 1000;
  const H = meta.height ?? 1250;
  const lado = Math.round(W * 0.17);
  const pad = Math.round(lado * 0.08);
  const rotulo = Math.round(lado * 0.2);
  const cw = lado + pad * 2;
  const ch = lado + pad * 2 + rotulo;
  const fundo = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${cw}" height="${ch}"><rect width="${cw}" height="${ch}" rx="${pad * 1.5}" fill="#fff" stroke="#38b6ff" stroke-width="${pad * 0.6}"/>` +
      `<text x="${cw / 2}" y="${pad + rotulo * 0.75}" text-anchor="middle" font-family="Noto Sans JP, sans-serif" font-weight="900" font-size="${rotulo * 0.7}" fill="#0a1a6b">BAIXE O APP</text></svg>`,
  );
  const selo = await sharp(fundo).composite([{ input: await qrPng(url, lado), left: pad, top: pad + rotulo }]).png().toBuffer();
  return sharp(imagem)
    .composite([{ input: selo, left: Math.round(W * 0.03), top: Math.round(H * 0.86) - ch }])
    .png()
    .toBuffer();
}

/* ---------- Geração ---------- */

export type ResultadoCartaz = { imagem: Buffer; custo: number; tentativas: number; avisos: string[] };

/**
 * Gera um cartaz e confere. Refaz até `maxTentativas` se o texto ou o produto sair errado;
 * se todas falharem, devolve a melhor tentativa com os avisos (o app mostra o alerta).
 */
export async function gerarCartaz(opcoes: {
  foto: Buffer; // foto original (a melhor do produto)
  fotoUrl: string; // mesma foto já enviada à fal.ai
  c: Criacao;
  formato: FormatoCartaz;
  loja: Loja;
  maxTentativas?: number;
}): Promise<ResultadoCartaz> {
  const { c, formato, loja } = opcoes;
  const f = await fal();
  const esperados = textosDoCartaz(c, formato, loja).map((x) => x.texto);
  const max = opcoes.maxTentativas ?? 3;
  let custo = 0;
  let melhor: { imagem: Buffer; problemas: string[] } | null = null;

  for (let i = 1; i <= max; i++) {
    const r = await f.subscribe(MODELO_CARTAZ, {
      input: {
        prompt: montarPrompt(c, formato, loja),
        image_urls: [opcoes.fotoUrl, await referencia(formato)],
        aspect_ratio: PROPORCAO[formato],
        resolution: "2K",
        output_format: "png",
      },
    });
    custo += CUSTO_CARTAZ;
    const url = (r.data as { images?: { url: string }[] }).images?.[0]?.url;
    if (!url) continue;
    let imagem: Buffer = await baixar(url);
    let semEspacoQr = false;
    if (loja.appUrl) {
      const q = await colocarQr(imagem, loja.appUrl);
      imagem = q.achou ? q.imagem : await seloQr(imagem, loja.appUrl);
      semEspacoQr = !q.achou;
    }
    const conf = await conferir(imagem, opcoes.foto, esperados);
    custo += conf.custo;
    const problemas: string[] = [
      ...(conf.dados.textos_corretos ? [] : ["texto"]),
      ...(conf.dados.produto_preservado ? [] : ["produto"]),
    ].length
      ? conf.dados.problemas.length
        ? conf.dados.problemas
        : ["texto ou produto diferente do esperado"]
      : [];
    if (semEspacoQr) problemas.push("a IA não deixou o espaço do QR; usado selo no canto");
    if (!problemas.length) return { imagem, custo, tentativas: i, avisos: [] };
    if (!melhor || problemas.length < melhor.problemas.length) melhor = { imagem, problemas };
  }
  if (!melhor) throw new Error("A fal.ai não devolveu o cartaz.");
  return { imagem: melhor.imagem, custo, tentativas: max, avisos: melhor.problemas };
}

/* ---------- Panfleto: PNG da IA → A4/A3 em PDF ---------- */

/**
 * O cartaz vem em 3:4; o A4 é mais alto (1:1,414). Em vez de cortar (perderia texto),
 * amplia para 300 dpi na largura e completa em cima e embaixo com o próprio fundo desfocado.
 */
export async function panfletoParaImpressao(cartaz: Buffer) {
  const L = 2480;
  const A = 3508;
  const frente = await sharp(cartaz).resize({ width: L, kernel: "lanczos3" }).png().toBuffer();
  const alturaFrente = (await sharp(frente).metadata()).height ?? A;
  const fundo = await sharp(cartaz).resize(L, A, { fit: "cover" }).blur(40).modulate({ brightness: 0.7 }).png().toBuffer();
  const png = await sharp(fundo)
    .composite([{ input: frente, top: Math.max(0, Math.round((A - alturaFrente) / 2)), left: 0 }])
    .png()
    .toBuffer();
  const pdf = async (largura: number, altura: number) => {
    const doc = await PDFDocument.create();
    const img = await doc.embedPng(png);
    doc.addPage([largura, altura]).drawImage(img, { x: 0, y: 0, width: largura, height: altura });
    return Buffer.from(await doc.save());
  };
  return {
    png,
    a4: await pdf(595.28, 841.89),
    a3: await pdf(841.89, 1190.55),
    previa: await sharp(png).resize(1240).jpeg({ quality: 85 }).toBuffer(),
  };
}
