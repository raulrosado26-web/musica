/** Variables públicas del cliente. Ver .env.example. */
export const env = {
  supabaseUrl: import.meta.env.VITE_SUPABASE_URL as string | undefined,
  supabaseAnonKey: import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined,
  /** URL base para el QR; si no hay, la del navegador. */
  publicUrl: ((import.meta.env.VITE_PUBLIC_URL as string | undefined) || window.location.origin).replace(/\/$/, ''),
}

export const isSupabaseConfigured =
  !!env.supabaseUrl && !!env.supabaseAnonKey && !env.supabaseUrl.includes('tu-proyecto')
