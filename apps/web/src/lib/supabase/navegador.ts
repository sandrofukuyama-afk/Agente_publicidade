"use client";

import { createBrowserClient } from "@supabase/ssr";

/** Cliente Supabase no navegador (usa a sessão dos cookies). Usado para enviar arquivos direto ao Storage. */
export function supabaseNavegador() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  );
}

export const BUCKET = "arquivos";
