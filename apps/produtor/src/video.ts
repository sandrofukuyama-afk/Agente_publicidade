import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { fal, subirParaFal, baixar, MODELO_VIDEO } from "./fal";

/** Formatos de vídeo entregues. */
export const FORMATOS = {
  vertical: { largura: 1080, altura: 1920, segundos: 8 },
  tv: { largura: 1920, altura: 1080, segundos: 10 },
} as const;
export type Formato = keyof typeof FORMATOS;

const PROIBIDO =
  "Keep the product exactly as in the image: same shape, colors, logos, text and proportions. Do not add, remove or morph objects. No people, no hands, no text.";

/* ---------- Kling (fal.ai) em fila: envia, consulta e baixa ---------- */

/** Envia o quadro inicial para animar. Devolve o id do pedido (guardado na tarefa para retomar depois). */
export async function enviarVideo(quadro: Buffer, movimento: string, segundos: number) {
  const f = await fal();
  const url = await subirParaFal(quadro, "quadro.jpg", "image/jpeg");
  const { request_id } = await f.queue.submit(MODELO_VIDEO, {
    input: { start_image_url: url, prompt: `${movimento}. ${PROIBIDO}`, duration: segundos, resolution: "1080p" },
  });
  return request_id;
}

/** "fila" | "gerando" | "pronto". */
export async function situacaoVideo(requestId: string) {
  const f = await fal();
  const s = await f.queue.status(MODELO_VIDEO, { requestId });
  return s.status === "COMPLETED" ? "pronto" : s.status === "IN_PROGRESS" ? "gerando" : "fila";
}

export async function baixarVideo(requestId: string) {
  const f = await fal();
  const r = await f.queue.result(MODELO_VIDEO, { requestId });
  const url = (r.data as { video?: { url?: string } })?.video?.url;
  if (!url) throw new Error("A fal.ai não devolveu o vídeo.");
  return baixar(url);
}

/* ---------- ffmpeg (no Zima, com prioridade baixa) ---------- */

function ffmpeg(args: string[]) {
  return new Promise<void>((ok, falha) => {
    const p = spawn("nice", ["-n", "15", "ffmpeg", "-hide_banner", "-loglevel", "error", "-y", ...args]);
    let erro = "";
    p.stderr.on("data", (d) => (erro += d));
    p.on("error", falha);
    p.on("close", (codigo) => (codigo === 0 ? ok() : falha(new Error(`ffmpeg falhou (${codigo}): ${erro.slice(-400)}`))));
  });
}

const SAIDA_MP4 = ["-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p", "-threads", "2", "-movflags", "+faststart"];

/**
 * Monta o vídeo final. Sem `camada`, entrega o vídeo animado diretamente (usado quando o cartaz
 * da IA já tem todo o texto embutido). Com `camada`, sobrepõe uma camada de texto PNG.
 * Ajusta para o tamanho exato do formato e adiciona trilha muda (algumas TVs e redes exigem áudio).
 */
export async function montarVideo(opcoes: { bruto: string; camada?: string; saida: string; formato: Formato }) {
  const { largura: L, altura: A, segundos } = FORMATOS[opcoes.formato];
  await fs.mkdir(path.dirname(opcoes.saida), { recursive: true });
  if (opcoes.camada) {
    await ffmpeg([
      "-i", opcoes.bruto,
      "-loop", "1", "-i", opcoes.camada,
      "-f", "lavfi", "-i", "anullsrc=channel_layout=stereo:sample_rate=48000",
      "-filter_complex",
      `[0:v]scale=${L}:${A}:force_original_aspect_ratio=increase,crop=${L}:${A},fps=30,setsar=1[v];` +
        `[1:v]format=rgba,fade=in:st=0.5:d=0.6:alpha=1[t];` +
        `[v][t]overlay=0:0:shortest=1,format=yuv420p[out]`,
      "-map", "[out]", "-map", "2:a",
      "-t", String(segundos),
      ...SAIDA_MP4,
      "-c:a", "aac", "-b:a", "96k",
      opcoes.saida,
    ]);
  } else {
    await ffmpeg([
      "-i", opcoes.bruto,
      "-f", "lavfi", "-i", "anullsrc=channel_layout=stereo:sample_rate=48000",
      "-filter_complex",
      `[0:v]scale=${L}:${A}:force_original_aspect_ratio=increase,crop=${L}:${A},fps=30,setsar=1,format=yuv420p[out]`,
      "-map", "[out]", "-map", "1:a",
      "-t", String(segundos),
      ...SAIDA_MP4,
      "-c:a", "aac", "-b:a", "96k",
      opcoes.saida,
    ]);
  }
}

/**
 * Vídeo sem IA (zoom lento sobre o quadro). Usado quando a fal.ai falha ou não tem chave,
 * para o pacote nunca ficar sem vídeo.
 */
export async function videoSemIA(opcoes: { quadro: string; saida: string; formato: Formato }) {
  const { largura: L, altura: A, segundos } = FORMATOS[opcoes.formato];
  const quadros = segundos * 30;
  await ffmpeg([
    "-loop", "1", "-i", opcoes.quadro,
    "-vf",
    `scale=${L * 2}:${A * 2}:force_original_aspect_ratio=increase,crop=${L * 2}:${A * 2},` +
      `zoompan=z='min(1+0.12*on/${quadros},1.12)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${quadros}:s=${L}x${A}:fps=30`,
    "-t", String(segundos),
    ...SAIDA_MP4,
    opcoes.saida,
  ]);
}

/** Primeiro quadro do vídeo final, para a prévia na tela. */
export async function capa(video: string, saida: string) {
  await ffmpeg(["-ss", "1.5", "-i", video, "-frames:v", "1", "-vf", "scale=540:-2", "-q:v", "4", saida]);
}
