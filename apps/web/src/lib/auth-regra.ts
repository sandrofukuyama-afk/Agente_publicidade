/** Só quem tem app_metadata.papel = "dono" (definido no Supabase pelo administrador). */
export function ehDono(claimsOuMeta: Record<string, unknown> | undefined | null) {
  if (!claimsOuMeta) return false;
  // Aceita as claims do JWT (com app_metadata dentro) ou o próprio app_metadata.
  const meta = (claimsOuMeta.app_metadata ?? claimsOuMeta) as { papel?: string };
  return meta.papel === "dono";
}
