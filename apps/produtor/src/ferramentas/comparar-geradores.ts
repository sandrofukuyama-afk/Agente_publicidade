/**
 * Compara geradores de imagem da fal.ai fazendo o mesmo cartaz a partir da mesma foto.
 * Uso: npx tsx src/ferramentas/comparar-geradores.ts <foto> <pasta-saida>
 * Gera um PNG por gerador/formato e uma folha de comparação (comparacao-post.jpg / comparacao-panfleto.jpg).
 */
import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { fal, subirParaFal, baixar } from "../fal";

const [foto, saida, refPost, refPanfleto] = process.argv.slice(2);
if (!foto || !saida) throw new Error("uso: comparar-geradores <foto> <pasta-saida>");

const TEXTOS = {
  loja: "CASABLANCA ELETROSHOP",
  produto: "MacBook Air M2 Seminovo",
  campanha: "BLACK FRIDAY",
  desconto: "25% DE DESCONTO",
  de: "¥119.800",
  por: "¥89.800",
  specs: ["CPU Apple M2 8 núcleos", "RAM 8 GB", "SSD 256 GB", "Tela 13,6\" Retina"],
  lista: ["Ideal para trabalho e estudo", "Bateria para o dia todo", "Revisado e com garantia"],
  contato: "WhatsApp 080-1234-5678",
};

function prompt(formato: "post" | "panfleto") {
  const t = TEXTOS;
  return `Create a ${formato === "post" ? "vertical 4:5 Instagram post" : "vertical A4 printed store flyer"} advertising the laptop in the reference photo.
STYLE: eye-catching Japanese/Brazilian electronics store promo flyer. Deep blue background with glowing neon light rays, bright blue neon frames, sparkles, high contrast, glossy 3D lettering. Like a Black Friday gaming notebook flyer.
PRODUCT: use the EXACT laptop from the reference photo, unchanged (same model, color, screen content, proportions). Remove its original background and place it large and well lit in the composition. Do not redraw or replace it.
LAYOUT AND EXACT TEXT (spell every word and number exactly as written, nothing else):
- Top left, white: "${t.loja}" and below in italic: "${t.produto}"
- Top right, tilted badge, black text on white/yellow with red border: "${t.campanha}"; below it a red ribbon with yellow text: "${t.desconto}"
- Right column, 4 neon spec cards with yellow values: ${t.specs.map((s) => `"${s}"`).join(", ")}
${formato === "panfleto" ? `- Checklist with yellow check icons: ${t.lista.map((s) => `"${s}"`).join(", ")}\n` : ""}- Bottom right, big yellow price box: small "DE ${t.de}" crossed out, red tag "POR APENAS", huge red price "${t.por}"
- Bottom yellow bar: "${t.contato}"
No other text, no logos of other brands, no watermarks.
TYPOGRAPHY: all lettering in heavy, bold CONDENSED sans-serif (like Impact / Anton / Bebas Neue style), slightly italic, tall and tight, with thick outlines and drop shadows, as in Japanese/Brazilian retail sale flyers. Prices extra large in condensed bold.`;
}

type Gerador = {
  nome: string;
  id: string;
  entrada: (url: string, formato: "post" | "panfleto") => Record<string, unknown>;
  custoEstimado: number;
};

const NANO = "google/nano-banana-2.1/edit";
const GERADORES: Gerador[] = [
  {
    nome: "A · Nano Banana 2.1 + letra condensada",
    id: NANO,
    entrada: (url, f) => ({ prompt: prompt(f), image_urls: [url], aspect_ratio: f === "post" ? "4:5" : "3:4", resolution: "2K", output_format: "png" }),
    custoEstimado: 0.063,
  },
  {
    nome: "B · Nano Banana 2.1 + letras do GPT",
    id: NANO,
    entrada: (url, f) => ({
      prompt: `${prompt(f)}
REFERENCES: image 1 is the product photo (use this exact laptop). Image 2 is ONLY a typography reference: copy its font style, letter weight, condensed italic lettering and price lettering. Do NOT copy its layout or background.`,
      image_urls: [url, f === "post" ? refUrls.post : refUrls.panfleto],
      aspect_ratio: f === "post" ? "4:5" : "3:4",
      resolution: "2K",
      output_format: "png",
    }),
    custoEstimado: 0.065,
  },
];

const f = await fal();
await fs.mkdir(saida, { recursive: true });
const original = await sharp(await fs.readFile(foto)).rotate().resize(1536, 1536, { fit: "inside" }).jpeg({ quality: 92 }).toBuffer();
const url = await subirParaFal(original, "produto.jpg", "image/jpeg");
const reduzir = async (arq: string) => sharp(await fs.readFile(arq)).resize(1024, 1024, { fit: "inside" }).jpeg({ quality: 88 }).toBuffer();
const refUrls = {
  post: refPost ? await subirParaFal(await reduzir(refPost), "ref-post.jpg", "image/jpeg") : url,
  panfleto: refPanfleto ? await subirParaFal(await reduzir(refPanfleto), "ref-panfleto.jpg", "image/jpeg") : url,
};

type Resultado = { gerador: Gerador; formato: "post" | "panfleto"; arquivo?: string; segundos: number; erro?: string };

async function rodar(g: Gerador, formato: "post" | "panfleto"): Promise<Resultado> {
  const t = Date.now();
  try {
    const r = await f.subscribe(g.id, { input: g.entrada(url, formato) });
    const u = (r.data as { images?: { url: string }[] }).images?.[0]?.url;
    if (!u) throw new Error("sem imagem na resposta");
    const arquivo = path.join(saida, `${formato}-${g.nome.replace(/[^a-z0-9]+/gi, "_")}.png`);
    await fs.writeFile(arquivo, await baixar(u));
    return { gerador: g, formato, arquivo, segundos: (Date.now() - t) / 1000 };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    const corpo = (e as { body?: unknown }).body;
    return { gerador: g, formato, segundos: (Date.now() - t) / 1000, erro: `${msg} ${corpo ? JSON.stringify(corpo).slice(0, 300) : ""}` };
  }
}

const resultados = await Promise.all(GERADORES.flatMap((g) => [rodar(g, "post"), rodar(g, "panfleto")]));

// Folha de comparação por formato: imagens lado a lado com nome, tempo e custo
for (const formato of ["post", "panfleto"] as const) {
  const lista = resultados.filter((r) => r.formato === formato);
  const L = 720;
  const A = formato === "post" ? 900 : 1018;
  const legenda = 90;
  const quadros = await Promise.all(
    lista.map(async (r) => {
      const imagem = r.arquivo
        ? await sharp(r.arquivo).resize(L, A, { fit: "contain", background: "#111" }).png().toBuffer()
        : await sharp({ create: { width: L, height: A, channels: 3, background: "#331111" } }).png().toBuffer();
      const texto = `<svg xmlns="http://www.w3.org/2000/svg" width="${L}" height="${legenda}"><rect width="100%" height="100%" fill="#000"/>
<text x="16" y="38" font-family="Noto Sans JP, sans-serif" font-size="30" font-weight="700" fill="#fff">${r.gerador.nome}</text>
<text x="16" y="74" font-family="Noto Sans JP, sans-serif" font-size="24" fill="${r.erro ? "#ff6b6b" : "#9fd4ff"}">${r.erro ? "falhou" : `${r.segundos.toFixed(0)} s · ~US$ ${r.gerador.custoEstimado.toFixed(3)}`}</text></svg>`;
      return sharp({ create: { width: L, height: A + legenda, channels: 3, background: "#000" } })
        .composite([{ input: Buffer.from(texto), top: 0, left: 0 }, { input: imagem, top: legenda, left: 0 }])
        .png()
        .toBuffer();
    }),
  );
  const colunas = Math.min(3, quadros.length);
  const linhas = Math.ceil(quadros.length / colunas);
  const folha = await sharp({ create: { width: colunas * L + (colunas + 1) * 20, height: linhas * (A + legenda) + (linhas + 1) * 20, channels: 3, background: "#222" } })
    .composite(quadros.map((q, i) => ({ input: q, left: 20 + (i % colunas) * (L + 20), top: 20 + Math.floor(i / colunas) * (A + legenda + 20) })))
    .jpeg({ quality: 82 })
    .toBuffer();
  await fs.writeFile(path.join(saida, `comparacao-${formato}.jpg`), folha);
}

for (const r of resultados) console.log(r.formato.padEnd(9), r.gerador.nome.padEnd(32), r.erro ? `ERRO ${r.erro}` : `${r.segundos.toFixed(1)} s`);
process.exit(0); // a conexão com o banco mantém o processo vivo
