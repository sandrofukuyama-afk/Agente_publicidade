import fs from "node:fs/promises";
import path from "node:path";
import { PASTA_ARQUIVOS } from "./config";

const UUID = /^[0-9a-f-]{36}$/i;

/** Pasta de um pacote no RAID. Recusa ids inválidos (evita sair da pasta). */
export function pastaDoPacote(id: string) {
  if (!UUID.test(id)) throw new Error("id inválido");
  return path.join(PASTA_ARQUIVOS, id);
}

/** Caminho seguro para um arquivo dentro do pacote. */
export function caminhoNoPacote(id: string, relativo: string) {
  const base = pastaDoPacote(id);
  const alvo = path.resolve(base, relativo);
  if (!alvo.startsWith(base + path.sep)) throw new Error("caminho inválido");
  return alvo;
}

export async function gravar(id: string, relativo: string, dados: Buffer | string) {
  const alvo = caminhoNoPacote(id, relativo);
  await fs.mkdir(path.dirname(alvo), { recursive: true });
  await fs.writeFile(alvo, dados);
  return alvo;
}

export async function gravarJson(id: string, relativo: string, dados: unknown) {
  return gravar(id, relativo, JSON.stringify(dados, null, 2));
}

export async function lerJson<T>(id: string, relativo: string): Promise<T | null> {
  try {
    return JSON.parse(await fs.readFile(caminhoNoPacote(id, relativo), "utf8")) as T;
  } catch {
    return null;
  }
}

/** Lista arquivos do pacote (caminhos relativos), em ordem. */
export async function listar(id: string, sub = ""): Promise<string[]> {
  const base = pastaDoPacote(id);
  const raiz = sub ? caminhoNoPacote(id, sub) : base;
  const saida: string[] = [];
  async function andar(dir: string) {
    let itens: import("node:fs").Dirent[] = [];
    try {
      itens = await fs.readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const it of itens) {
      const p = path.join(dir, it.name);
      if (it.isDirectory()) await andar(p);
      else saida.push(path.relative(base, p));
    }
  }
  await andar(raiz);
  return saida.sort();
}

/** Fotos enviadas pelo celular (originais/foto-N.ext). */
export async function fotosOriginais(id: string) {
  return (await listar(id, "originais")).filter((f) => /foto-\d+\.(jpg|jpeg|png|webp)$/i.test(f));
}
