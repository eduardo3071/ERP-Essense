/**
 * Chaves do Supabase.
 * O Supabase substituiu as chaves "anon" e "service_role" por
 * "Publishable key" (sb_publishable_…) e "Secret key" (sb_secret_…).
 * Aceitamos os nomes novos e, por compatibilidade, os antigos.
 */
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;

export const SUPABASE_PUBLISHABLE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/** Só no servidor: nunca exponha ao navegador. */
export function supabaseSecretKey() {
  return process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
}
