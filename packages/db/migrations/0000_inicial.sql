CREATE TABLE "ativos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tipo" text NOT NULL,
	"caminho" text NOT NULL,
	"mime" text NOT NULL,
	"bytes" integer,
	"largura" integer,
	"altura" integer,
	"marca_id" uuid,
	"produto_id" uuid,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "marcas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nome" text NOT NULL,
	"logo_ativo_id" uuid,
	"cores" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"fontes" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"tom_de_voz" text,
	"publico_alvo" text,
	"contato" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"evitar" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pacotes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"produto_id" uuid NOT NULL,
	"status" text DEFAULT 'na_fila' NOT NULL,
	"etapa_atual" text,
	"estrategia" jsonb,
	"custo_estimado" double precision,
	"custo_real" double precision DEFAULT 0 NOT NULL,
	"erro" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"concluido_em" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "pecas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"pacote_id" uuid NOT NULL,
	"rede" text NOT NULL,
	"formato" text NOT NULL,
	"angulo" text,
	"titulo" text,
	"legenda" text,
	"hashtags" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"roteiro" text,
	"ativo_id" uuid,
	"versao" integer DEFAULT 1 NOT NULL,
	"comentario_refazer" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "produtos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"marca_id" uuid NOT NULL,
	"nome" text,
	"descricao" text NOT NULL,
	"oferta" text,
	"chamada" text,
	"observacao" text,
	"analise" jsonb,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tarefas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"pacote_id" uuid,
	"tipo" text NOT NULL,
	"status" text DEFAULT 'pendente' NOT NULL,
	"entrada" jsonb,
	"saida" jsonb,
	"tentativas" integer DEFAULT 0 NOT NULL,
	"custo" double precision DEFAULT 0 NOT NULL,
	"erro" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"iniciado_em" timestamp with time zone,
	"concluido_em" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "ativos" ADD CONSTRAINT "ativos_marca_id_marcas_id_fk" FOREIGN KEY ("marca_id") REFERENCES "public"."marcas"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ativos" ADD CONSTRAINT "ativos_produto_id_produtos_id_fk" FOREIGN KEY ("produto_id") REFERENCES "public"."produtos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pacotes" ADD CONSTRAINT "pacotes_produto_id_produtos_id_fk" FOREIGN KEY ("produto_id") REFERENCES "public"."produtos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pecas" ADD CONSTRAINT "pecas_pacote_id_pacotes_id_fk" FOREIGN KEY ("pacote_id") REFERENCES "public"."pacotes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "produtos" ADD CONSTRAINT "produtos_marca_id_marcas_id_fk" FOREIGN KEY ("marca_id") REFERENCES "public"."marcas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tarefas" ADD CONSTRAINT "tarefas_pacote_id_pacotes_id_fk" FOREIGN KEY ("pacote_id") REFERENCES "public"."pacotes"("id") ON DELETE cascade ON UPDATE no action;