import { supabase } from '../supabase'
import { createLocalBackend } from './localBackend'
import { createSupabaseBackend } from './supabaseBackend'
import type { Backend } from './types'

export * from './types'

/** Supabase si hay claves en .env.local; si no, modo demo local. */
export const backend: Backend = supabase ? createSupabaseBackend(supabase) : createLocalBackend()
