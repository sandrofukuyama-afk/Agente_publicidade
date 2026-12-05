import { spawn } from "node:child_process";
import { gravarConfig } from "./banco";
import { PORTA, RAIZ_PRODUTOR } from "./config";

/**
 * Abre um túnel Cloudflare (gratuito, sem domínio) até o servidor local
 * e grava o endereço público no banco para o app saber onde buscar os arquivos.
 * O endereço muda quando o túnel reinicia; o app sempre lê o atual.
 */
export function iniciarTunel() {
  const abrir = () => {
    const proc = spawn("cloudflared", ["tunnel", "--no-autoupdate", "--url", `http://127.0.0.1:${PORTA}`], {
      env: { ...process.env, HOME: RAIZ_PRODUTOR },
    });
    const ler = (b: Buffer) => {
      const m = b.toString().match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/);
      if (m) {
        console.log(`[tunel] endereço público: ${m[0]}`);
        gravarConfig("url_produtor", m[0]).catch((e) => console.error("[tunel] não gravou o endereço", e));
      }
    };
    proc.stdout.on("data", ler);
    proc.stderr.on("data", ler);
    proc.on("exit", (codigo) => {
      console.warn(`[tunel] encerrou (código ${codigo}); reabrindo em 10 s`);
      setTimeout(abrir, 10_000);
    });
  };
  abrir();
}
