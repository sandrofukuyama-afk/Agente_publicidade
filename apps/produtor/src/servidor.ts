import http from "node:http";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { spawn } from "node:child_process";
import { conferir, obterSegredo } from "./assinatura";
import { caminhoNoPacote, listar, pastaDoPacote } from "./arquivos";
import { PORTA, SECOES } from "./config";

const TIPOS: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".mp4": "video/mp4",
  ".pdf": "application/pdf",
  ".json": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
};
const MAX_FOTO = 25 * 1024 * 1024;

function cors(res: http.ServerResponse) {
  // Links e envios são protegidos por assinatura; qualquer origem pode usá-los.
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, PUT, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Range");
  res.setHeader("Access-Control-Expose-Headers", "Content-Length, Content-Range, Accept-Ranges");
}

function erro(res: http.ServerResponse, status: number, msg: string) {
  res.writeHead(status, { "Content-Type": "text/plain; charset=utf-8" });
  res.end(msg);
}

async function autorizado(url: URL, recurso: string) {
  const seg = await obterSegredo();
  return conferir(seg, recurso, Number(url.searchParams.get("e")), url.searchParams.get("s") ?? "");
}

async function servirArquivo(req: http.IncomingMessage, res: http.ServerResponse, alvo: string, baixar: boolean) {
  let info: fs.Stats;
  try {
    info = await fsp.stat(alvo);
  } catch {
    return erro(res, 404, "não encontrado");
  }
  const tipo = TIPOS[path.extname(alvo).toLowerCase()] ?? "application/octet-stream";
  const cab: Record<string, string | number> = {
    "Content-Type": tipo,
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, max-age=3600",
  };
  if (baixar) cab["Content-Disposition"] = `attachment; filename="${path.basename(alvo)}"`;

  // Suporte a Range: o celular precisa disso para tocar vídeo.
  const range = req.headers.range?.match(/bytes=(\d*)-(\d*)/);
  if (range) {
    const inicio = range[1] ? Number(range[1]) : info.size - Number(range[2]);
    const fim = range[1] && range[2] ? Math.min(Number(range[2]), info.size - 1) : info.size - 1;
    if (inicio > fim || inicio < 0) return erro(res, 416, "intervalo inválido");
    res.writeHead(206, { ...cab, "Content-Range": `bytes ${inicio}-${fim}/${info.size}`, "Content-Length": fim - inicio + 1 });
    fs.createReadStream(alvo, { start: inicio, end: fim }).pipe(res);
    return;
  }
  res.writeHead(200, { ...cab, "Content-Length": info.size });
  fs.createReadStream(alvo).pipe(res);
}

async function receberFoto(req: http.IncomingMessage, res: http.ServerResponse, id: string, nome: string) {
  if (!/^foto-\d{1,2}\.(jpg|png|webp)$/.test(nome)) return erro(res, 400, "nome inválido");
  const partes: Buffer[] = [];
  let total = 0;
  for await (const parte of req) {
    total += (parte as Buffer).length;
    if (total > MAX_FOTO) return erro(res, 413, "foto grande demais");
    partes.push(parte as Buffer);
  }
  const dados = Buffer.concat(partes);
  // Confere a "assinatura" do formato (JPEG, PNG ou WEBP) em vez de confiar no nome.
  const ehImagem =
    (dados[0] === 0xff && dados[1] === 0xd8) ||
    dados.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) ||
    (dados.subarray(0, 4).toString() === "RIFF" && dados.subarray(8, 12).toString() === "WEBP");
  if (!ehImagem) return erro(res, 415, "não é uma imagem");
  const alvo = caminhoNoPacote(id, `originais/${nome}`);
  await fsp.mkdir(path.dirname(alvo), { recursive: true });
  await fsp.writeFile(alvo, dados);
  res.writeHead(201, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ ok: true, bytes: dados.length }));
}

async function enviarZip(res: http.ServerResponse, id: string, secao: string) {
  const base = pastaDoPacote(id);
  const pastas = secao === "tudo" ? [...SECOES, "textos.md"] : [secao];
  const existentes = [];
  for (const p of pastas) if (fs.existsSync(path.join(base, p))) existentes.push(p);
  if (!existentes.length) return erro(res, 404, "nada para baixar ainda");
  res.writeHead(200, {
    "Content-Type": "application/zip",
    "Content-Disposition": `attachment; filename="anuncios-${secao}-${id.slice(0, 8)}.zip"`,
  });
  // zip -r - : escreve o zip direto na resposta, sem arquivo temporário.
  const zip = spawn("nice", ["-n", "15", "zip", "-r", "-q", "-", ...existentes], { cwd: base });
  zip.stdout.pipe(res);
  zip.on("error", () => res.end());
}

async function manifesto(res: http.ServerResponse, id: string) {
  let textos: unknown = null;
  try {
    textos = JSON.parse(await fsp.readFile(caminhoNoPacote(id, "textos.json"), "utf8"));
  } catch {}
  const arquivos = await listar(id);
  res.writeHead(200, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(JSON.stringify({ textos, arquivos: arquivos.filter((a) => !a.startsWith("trabalho/")) }));
}

export function iniciarServidor() {
  const servidor = http.createServer(async (req, res) => {
    cors(res);
    try {
      if (req.method === "OPTIONS") return res.writeHead(204).end();
      const url = new URL(req.url ?? "/", "http://local");
      const partes = url.pathname.split("/").filter(Boolean).map(decodeURIComponent);

      if (url.pathname === "/saude") return res.writeHead(200).end("ok");

      const [rota, id] = partes;
      if (!id || !/^[0-9a-f-]{36}$/i.test(id)) return erro(res, 404, "não encontrado");

      if (rota === "enviar" && req.method === "PUT" && partes.length === 3) {
        if (!(await autorizado(url, `enviar/${id}`))) return erro(res, 403, "link vencido ou inválido");
        return receberFoto(req, res, id, partes[2]);
      }
      if (req.method !== "GET") return erro(res, 405, "método não permitido");
      if (!(await autorizado(url, `pacote/${id}`))) return erro(res, 403, "link vencido ou inválido");

      if (rota === "a" && partes.length > 2) {
        const relativo = partes.slice(2).join("/");
        if (relativo.startsWith("trabalho/")) return erro(res, 404, "não encontrado");
        return servirArquivo(req, res, caminhoNoPacote(id, relativo), url.searchParams.get("baixar") === "1");
      }
      if (rota === "zip" && partes.length === 3) {
        if (partes[2] !== "tudo" && !(SECOES as readonly string[]).includes(partes[2])) return erro(res, 404, "seção inválida");
        return enviarZip(res, id, partes[2]);
      }
      if (rota === "manifesto") return manifesto(res, id);
      return erro(res, 404, "não encontrado");
    } catch (e) {
      console.error("[servidor]", e);
      if (!res.headersSent) erro(res, 500, "erro interno");
      else res.end();
    }
  });
  servidor.listen(PORTA, "127.0.0.1", () => console.log(`[servidor] ouvindo em http://127.0.0.1:${PORTA}`));
  return servidor;
}
