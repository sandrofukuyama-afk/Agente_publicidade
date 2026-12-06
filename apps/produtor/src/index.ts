/**
 * Produtor do Zima: recebe fotos, produz os pacotes e serve os arquivos.
 * Fica ligado o tempo todo (ZimaOS). O app na Vercel só cria a fila e mostra o resultado.
 */
import "./config"; // primeiro: carrega o .env antes da conexão com o banco
import { asc, eq, inArray } from "drizzle-orm";
import { pacotes } from "@agente/db";
import { db, gravarConfig, lerConfig } from "./banco";
import { SEM_TUNEL } from "./config";
import { iniciarServidor } from "./servidor";
import { iniciarTunel } from "./tunel";
import { obterSegredo } from "./assinatura";
import { custoDoMes, produzirPacote } from "./producao";

const LIMITE_PADRAO = 30; // US$ por mês, ajustável em configuracoes.limite_mensal_usd

async function batimento() {
  try {
    await gravarConfig("produtor_visto_em", new Date().toISOString());
  } catch (e) {
    console.error("[produtor] batimento falhou", e);
  }
}

async function proximo() {
  const [p] = await db
    .select({ id: pacotes.id, status: pacotes.status })
    .from(pacotes)
    .where(inArray(pacotes.status, ["na_fila", "produzindo"]))
    .orderBy(asc(pacotes.criadoEm))
    .limit(1);
  return p ?? null;
}

async function laco() {
  for (;;) {
    try {
      const p = await proximo();
      if (p) {
        const limite = Number((await lerConfig("limite_mensal_usd")) ?? LIMITE_PADRAO);
        // Pacote novo só começa se o mês ainda tem orçamento; um já começado termina.
        if (p.status === "na_fila" && (await custoDoMes()) >= limite) {
          await db
            .update(pacotes)
            .set({ status: "erro", erro: `Limite mensal de US$ ${limite} atingido. Aumente em configurações ou aguarde o próximo mês.` })
            .where(eq(pacotes.id, p.id));
        } else {
          console.log(`[produtor] produzindo ${p.id}`);
          await produzirPacote(p.id);
          continue;
        }
      }
    } catch (e) {
      console.error("[produtor] erro no laço", e);
    }
    await new Promise((r) => setTimeout(r, 5000));
  }
}

await obterSegredo();
iniciarServidor();
if (!SEM_TUNEL) iniciarTunel();
await batimento();
setInterval(batimento, 30_000);
console.log("[produtor] pronto; aguardando pacotes");
laco();
