import { doublePrecision, integer, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

const id = () => uuid("id").primaryKey().defaultRandom();

const momento = (nome: string) => timestamp(nome, { withTimezone: true });
const criadoEm = () => momento("criado_em").notNull().defaultNow();

/** Marca atendida: identidade visual e tom de voz usados em todo pacote. */
export const marcas = pgTable("marcas", {
  id: id(),
  nome: text("nome").notNull(),
  logoAtivoId: uuid("logo_ativo_id"),
  cores: jsonb("cores").$type<string[]>().notNull().default([]),
  fontes: jsonb("fontes").$type<string[]>().notNull().default([]),
  tomDeVoz: text("tom_de_voz"),
  publicoAlvo: text("publico_alvo"),
  contato: jsonb("contato")
    .$type<{ whatsapp?: string; site?: string; instagram?: string; endereco?: string }>()
    .notNull()
    .default({}),
  evitar: text("evitar"),
  criadoEm: criadoEm(),
});

/** Produto enviado pelo usuário: fotos + descrição. */
export const produtos = pgTable("produtos", {
  id: id(),
  /** Opcional desde o fluxo simples (só fotos + pedido). */
  marcaId: uuid("marca_id").references(() => marcas.id, { onDelete: "cascade" }),
  nome: text("nome"),
  descricao: text("descricao"),
  /** O que o usuário escreveu sobre o produto (preço, desconto, observações). */
  pedido: text("pedido"),
  oferta: text("oferta"),
  chamada: text("chamada"),
  observacao: text("observacao"),
  /** Resultado do agente Analista (produto, benefícios, público, categoria). */
  analise: jsonb("analise").$type<Record<string, unknown>>(),
  criadoEm: criadoEm(),
});

export const statusPacote = ["na_fila", "produzindo", "pronto", "erro"] as const;

/** Uma produção completa para um produto. */
export const pacotes = pgTable("pacotes", {
  id: id(),
  produtoId: uuid("produto_id")
    .notNull()
    .references(() => produtos.id, { onDelete: "cascade" }),
  status: text("status", { enum: statusPacote }).notNull().default("na_fila"),
  /** Título curto para a lista; os textos completos ficam nos arquivos do Zima. */
  titulo: text("titulo"),
  etapaAtual: text("etapa_atual"),
  /** Resultado do agente Estrategista (conceito + ângulos de venda). */
  estrategia: jsonb("estrategia").$type<Record<string, unknown>>(),
  custoEstimado: doublePrecision("custo_estimado"),
  custoReal: doublePrecision("custo_real").notNull().default(0),
  erro: text("erro"),
  criadoEm: criadoEm(),
  concluidoEm: momento("concluido_em"),
});

export const redes = ["instagram", "facebook", "tiktok", "todas"] as const;

/** Uma peça do pacote (post, story, vídeo, legenda...). */
export const pecas = pgTable("pecas", {
  id: id(),
  pacoteId: uuid("pacote_id")
    .notNull()
    .references(() => pacotes.id, { onDelete: "cascade" }),
  rede: text("rede", { enum: redes }).notNull(),
  /** ex.: feed_4x5, story_9x16, carrossel, video_9x16, texto */
  formato: text("formato").notNull(),
  angulo: text("angulo"),
  titulo: text("titulo"),
  legenda: text("legenda"),
  hashtags: jsonb("hashtags").$type<string[]>().notNull().default([]),
  roteiro: text("roteiro"),
  ativoId: uuid("ativo_id"),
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

/** Qualquer arquivo guardado no Supabase Storage. */
export const ativos = pgTable("ativos", {
  id: id(),
  tipo: text("tipo", { enum: tiposAtivo }).notNull(),
  /** Caminho do arquivo no Supabase Storage (bucket/caminho). */
  caminho: text("caminho").notNull(),
  mime: text("mime").notNull(),
  bytes: integer("bytes"),
  largura: integer("largura"),
  altura: integer("altura"),
  marcaId: uuid("marca_id").references(() => marcas.id, { onDelete: "set null" }),
  produtoId: uuid("produto_id").references(() => produtos.id, { onDelete: "cascade" }),
  criadoEm: criadoEm(),
});

export const statusTarefa = ["pendente", "executando", "concluida", "falhou"] as const;

/** Fila de trabalho: cada chamada de IA ou montagem. */
export const tarefas = pgTable("tarefas", {
  id: id(),
  pacoteId: uuid("pacote_id").references(() => pacotes.id, { onDelete: "cascade" }),
  tipo: text("tipo").notNull(),
  status: text("status", { enum: statusTarefa }).notNull().default("pendente"),
  entrada: jsonb("entrada").$type<Record<string, unknown>>(),
  saida: jsonb("saida").$type<Record<string, unknown>>(),
  tentativas: integer("tentativas").notNull().default(0),
  custo: doublePrecision("custo").notNull().default(0),
  erro: text("erro"),
  criadoEm: criadoEm(),
  iniciadoEm: momento("iniciado_em"),
  concluidoEm: momento("concluido_em"),
});

/** Configurações do app (chaves das IAs, endereço e estado do produtor no Zima). */
export const configuracoes = pgTable("configuracoes", {
  chave: text("chave").primaryKey(),
  valor: text("valor").notNull(),
  atualizadoEm: momento("atualizado_em").notNull().defaultNow(),
});
