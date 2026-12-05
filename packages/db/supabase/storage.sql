-- Aplicado no Supabase (migração "storage_arquivos"). Guardado aqui como registro.
-- Bucket privado "arquivos": logos, fotos de produto, imagens/vídeos gerados.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('arquivos', 'arquivos', false, 52428800,
  array['image/png','image/jpeg','image/webp','image/svg+xml','image/heic','image/heif','video/mp4','video/quicktime','audio/mpeg','audio/wav'])
on conflict (id) do nothing;

-- Só o dono (app_metadata.papel = 'dono') lê e grava no bucket "arquivos".
create policy "dono le arquivos" on storage.objects for select to authenticated
  using (bucket_id = 'arquivos' and (select auth.jwt() -> 'app_metadata' ->> 'papel') = 'dono');
create policy "dono envia arquivos" on storage.objects for insert to authenticated
  with check (bucket_id = 'arquivos' and (select auth.jwt() -> 'app_metadata' ->> 'papel') = 'dono');
create policy "dono altera arquivos" on storage.objects for update to authenticated
  using (bucket_id = 'arquivos' and (select auth.jwt() -> 'app_metadata' ->> 'papel') = 'dono');
create policy "dono apaga arquivos" on storage.objects for delete to authenticated
  using (bucket_id = 'arquivos' and (select auth.jwt() -> 'app_metadata' ->> 'papel') = 'dono');
