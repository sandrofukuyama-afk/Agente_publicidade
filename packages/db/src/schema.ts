import { sql } from "drizzle-orm";
import { integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

const id = () =>
  text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID());

const criadoEm = () =>
  integer("criado_em", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`);

/** Marca atendida: identidade visual e tom de voz usados em todo pacote. */
export const marcas = sqliteTable("marcas", {
  id: id(),
  nome: text("nome").notNull(),
  logoAtivoId: text("logo_ativo_id"),
  cores: text("cores", { mode: "json" }).$type<string[]>().notNull().default([]),
  fontes: text("fontes", { mode: "json" }).$type<string[]>().notNull().default([]),
  tomDeVoz: text("tom_de_voz"),
  publicoAlvo: text("publico_alvo"),
  contato: text("contato", { mode: "json" })
    .$type<{ whatsapp?: string; site?: string; instagram?: string; endereco?: string }>()
    .notNull()
    .default({}),
  evitar: text("evitar"),
  criadoEm: criadoEm(),
});

/** Produto enviado pelo usuário: fotos + descrição. */
export const produtos = sqliteTable("produtos", {
  id: id(),
  marcaId: text("marca_id")
    .notNull()
    .references(() => marcas.id, { onDelete: "cascade" }),
  nome: text("nome"),
  descricao: text("descricao").notNull(),
  oferta: text("oferta"),
  chamada: text("chamada"),
  observacao: text("observacao"),
  /** Resultado do agente Analista (produto, benefícios, público, categoria). */
  analise: text("analise", { mode: "json" }).$type<Record<string, unknown>>(),
  criadoEm: criadoEm(),
});

export const statusPacote = ["na_fila", "produzindo", "pronto", "erro"] as const;

/** Uma produção completa para um produto. */
export const pacotes = sqliteTable("pacotes", {
  id: id(),
  produtoId: text("produto_id")
    .notNull()
    .references(() => produtos.id, { onDelete: "cascade" }),
  status: text("status", { enum: statusPacote }).notNull().default("na_fila"),
  etapaAtual: text("etapa_atual"),
  /** Resultado do agente Estrategista (conceito + ângulos de venda). */
  estrategia: text("estrategia", { mode: "json" }).$type<Record<string, unknown>>(),
  custoEstimado: real("custo_estimado"),
  custoReal: real("custo_real").notNull().default(0),
  erro: text("erro"),
  criadoEm: criadoEm(),
  concluidoEm: integer("concluido_em", { mode: "timestamp" }),
});

export const redes = ["instagram", "facebook", "tiktok", "todas"] as const;

/** Uma peça do pacote (post, story, vídeo, legenda...). */
export const pecas = sqliteTable("pecas", {
  id: id(),
  pacoteId: text("pacote_id")
    .notNull()
    .references(() => pacotes.id, { onDelete: "cascade" }),
  rede: text("rede", { enum: redes }).notNull(),
  /** ex.: feed_4x5, story_9x16, carrossel, video_9x16, texto */
  formato: text("formato").notNull(),
  angulo: text("angulo"),
  titulo: text("titulo"),
  legenda: text("legenda"),
  hashtags: text("hashtags", { mode: "json" }).$type<string[]>().notNull().default([]),
  roteiro: text("roteiro"),
  ativoId: text("ativo_id"),
  versao: integer("versao").notNull().default(1),
  comentarioRefazer: text("comentario_refazer"),
  criadoEm: criadoEm(),
});

export const tiposAtivo = [
  "foto_original",
  "foto_tratada",
  "logo",
  "cenario",
  "imagem_final",
  "video",
  "audio",
  "outro",
] as const;

/** Qualquer arquivo guardado em storage/. */
export const ativos = sqliteTable("ativos", {
  id: id(),
  tipo: text("tipo", { enum: tiposAtivo }).notNull(),
  /** Caminho relativo à pasta storage/. */
  caminho: text("caminho").notNull(),
  mime: text("mime").notNull(),
  bytes: integer("bytes"),
  largura: integer("largura"),
  altura: integer("altura"),
  marcaId: text("marca_id").references(() => marcas.id, { onDelete: "set null" }),
  produtoId: text("produto_id").references(() => produtos.id, { onDelete: "cascade" }),
  criadoEm: criadoEm(),
});

export const statusTarefa = ["pendente", "executando", "concluida", "falhou"] as const;

/** Fila de trabalho: cada chamada de IA ou montagem. */
export const tarefas = sqliteTable("tarefas", {
  id: id(),
  pacoteId: text("pacote_id").references(() => pacotes.id, { onDelete: "cascade" }),
  tipo: text("tipo").notNull(),
  status: text("status", { enum: statusTarefa }).notNull().default("pendente"),
  entrada: text("entrada", { mode: "json" }).$type<Record<string, unknown>>(),
  saida: text("saida", { mode: "json" }).$type<Record<string, unknown>>(),
  tentativas: integer("tentativas").notNull().default(0),
  custo: real("custo").notNull().default(0),
  erro: text("erro"),
  criadoEm: criadoEm(),
  iniciadoEm: integer("iniciado_em", { mode: "timestamp" }),
  concluidoEm: integer("concluido_em", { mode: "timestamp" }),
});
