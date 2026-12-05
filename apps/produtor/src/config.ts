import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const aqui = path.dirname(fileURLToPath(import.meta.url));
export const RAIZ_PRODUTOR = path.resolve(aqui, "..");
const RAIZ_PROJETO = path.resolve(RAIZ_PRODUTOR, "../..");

// .env do projeto (DATABASE_URL etc.). Variáveis já definidas no ambiente têm prioridade.
const arquivoEnv = path.join(RAIZ_PROJETO, ".env");
if (fs.existsSync(arquivoEnv)) process.loadEnvFile(arquivoEnv);

/** Onde ficam os pacotes gerados (no RAID do Zima). */
export const PASTA_ARQUIVOS =
  process.env.PASTA_ARQUIVOS ?? path.resolve(RAIZ_PROJETO, "../Agente_Publicidade_Arquivos");
export const PASTA_FONTES = path.join(RAIZ_PRODUTOR, "fontes");
export const PORTA = Number(process.env.PORTA_PRODUTOR ?? 8787);
/** Desliga o túnel (útil em testes locais). */
export const SEM_TUNEL = process.env.SEM_TUNEL === "1";

/** Seções do resultado = pastas dentro de cada pacote. */
export const SECOES = ["instagram-facebook", "tiktok-reels", "tv", "impressao", "site"] as const;
export type Secao = (typeof SECOES)[number];

/** Custos estimados da fal.ai (US$), usados no controle do limite mensal. Ajuste se a fatura mostrar outro valor. */
export const CUSTO_FAL = {
  recortePorImagem: Number(process.env.CUSTO_RECORTE ?? 0.01),
  videoPorSegundo: Number(process.env.CUSTO_VIDEO_SEGUNDO ?? 0.15),
};
