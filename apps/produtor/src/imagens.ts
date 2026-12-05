import sharp from "sharp";
import { MODELO_RECORTE, baixar, fal, subirParaFal } from "./fal";

// Processamento de imagem com prioridade baixa no Zima: no máximo 2 núcleos.
sharp.concurrency(2);

/**
 * Remove o fundo da foto com BiRefNet (fal.ai). O produto não é redesenhado:
 * o modelo só separa o objeto do fundo. Devolve PNG transparente.
 */
export async function recortar(foto: Buffer) {
  const f = await fal();
  // Normaliza a orientação (EXIF) antes de enviar.
  const preparada = await sharp(foto).rotate().jpeg({ quality: 95 }).toBuffer();
  const url = await subirParaFal(preparada, "foto.jpg", "image/jpeg");
  const r = await f.subscribe(MODELO_RECORTE, {
    input: {
      image_url: url,
      model: "General Use (Heavy)",
      operating_resolution: "2048x2048",
      refine_foreground: true,
      output_format: "png",
    },
  });
  const saida = r.data as { image?: { url: string } };
  if (!saida.image?.url) throw new Error("O recorte não devolveu imagem.");
  return baixar(saida.image.url);
}

/**
 * Imagem para site: produto recortado, centralizado num quadrado com margem,
 * sobre fundo liso (branco ou cinza claro), sem sombra. Melhoria leve de nitidez e contraste,
 * sem alterar o produto.
 */
export async function imagemParaSite(recorte: Buffer, fundo: "branco" | "cinza", lado = 2000) {
  const cor = fundo === "branco" ? { r: 255, g: 255, b: 255 } : { r: 240, g: 240, b: 240 };
  const aparado = await sharp(recorte).trim({ threshold: 1 }).toBuffer();
  const area = Math.round(lado * 0.84);
  const produto = await sharp(aparado)
    .resize(area, area, { fit: "inside", withoutEnlargement: false })
    .modulate({ brightness: 1.02 })
    .sharpen({ sigma: 0.6 })
    .toBuffer();
  return sharp({ create: { width: lado, height: lado, channels: 3, background: cor } })
    .composite([{ input: produto, gravity: "centre" }])
    .jpeg({ quality: 92, mozjpeg: true })
    .toBuffer();
}

/** Produto recortado e aparado, em PNG, para usar nas artes e nos quadros de vídeo. */
export async function recorteAparado(recorte: Buffer, maxLado = 1600) {
  return sharp(recorte).trim({ threshold: 1 }).resize(maxLado, maxLado, { fit: "inside" }).png().toBuffer();
}

/** Foto em JPEG leve para enviar ao Claude (máx. 1568 px, recomendado para visão). */
export async function fotoParaAnalise(foto: Buffer) {
  return sharp(foto).rotate().resize(1568, 1568, { fit: "inside", withoutEnlargement: true }).jpeg({ quality: 85 }).toBuffer();
}
