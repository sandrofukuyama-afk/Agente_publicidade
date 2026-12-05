-- O app acessa o banco direto pelo servidor (Vercel), nunca pelo navegador.
-- RLS ligado sem políticas bloqueia o acesso público pela API do Supabase.
ALTER TABLE "marcas" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "produtos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "pacotes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "pecas" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "ativos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "tarefas" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE INDEX "produtos_marca_id_idx" ON "produtos" ("marca_id");--> statement-breakpoint
CREATE INDEX "pacotes_produto_id_idx" ON "pacotes" ("produto_id");--> statement-breakpoint
CREATE INDEX "pecas_pacote_id_idx" ON "pecas" ("pacote_id");--> statement-breakpoint
CREATE INDEX "ativos_marca_id_idx" ON "ativos" ("marca_id");--> statement-breakpoint
CREATE INDEX "ativos_produto_id_idx" ON "ativos" ("produto_id");--> statement-breakpoint
CREATE INDEX "tarefas_pacote_id_idx" ON "tarefas" ("pacote_id");--> statement-breakpoint
CREATE INDEX "tarefas_fila_idx" ON "tarefas" ("status", "criado_em");
