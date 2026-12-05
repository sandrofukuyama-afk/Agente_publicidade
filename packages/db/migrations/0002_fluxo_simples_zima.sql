CREATE TABLE "configuracoes" (
	"chave" text PRIMARY KEY NOT NULL,
	"valor" text NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "produtos" ALTER COLUMN "marca_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "produtos" ALTER COLUMN "descricao" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "pacotes" ADD COLUMN "titulo" text;--> statement-breakpoint
ALTER TABLE "produtos" ADD COLUMN "pedido" text;--> statement-breakpoint
ALTER TABLE "configuracoes" ENABLE ROW LEVEL SECURITY;