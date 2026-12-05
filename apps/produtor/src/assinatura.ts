import crypto from "node:crypto";
import { gravarConfig, lerConfig } from "./banco";

let segredo: string | null = null;

/** Segredo compartilhado com o app (guardado no banco) para assinar links de arquivos e envios. */
export async function obterSegredo() {
  if (segredo) return segredo;
  segredo = await lerConfig("segredo_arquivos");
  if (!segredo) {
    segredo = crypto.randomBytes(32).toString("hex");
    await gravarConfig("segredo_arquivos", segredo);
  }
  return segredo;
}

export function assinar(seg: string, recurso: string, expira: number) {
  return crypto.createHmac("sha256", seg).update(`${recurso}:${expira}`).digest("base64url");
}

export function conferir(seg: string, recurso: string, expira: number, assinatura: string) {
  if (!Number.isFinite(expira) || expira < Date.now() / 1000) return false;
  const certa = Buffer.from(assinar(seg, recurso, expira));
  const veio = Buffer.from(assinatura ?? "");
  return certa.length === veio.length && crypto.timingSafeEqual(certa, veio);
}
