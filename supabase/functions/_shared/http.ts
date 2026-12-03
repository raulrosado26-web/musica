import { createClient, type SupabaseClient } from 'jsr:@supabase/supabase-js@2'

export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json; charset=utf-8' },
  })
}

export function clientIp(req: Request): string {
  const fwd = req.headers.get('x-forwarded-for')
  return (fwd?.split(',')[0] || req.headers.get('cf-connecting-ip') || req.headers.get('x-real-ip') || 'desconocida').trim()
}

let admin: SupabaseClient | null = null
/** Cliente con service_role: ignora RLS. Solo existe dentro de las Edge Functions. */
export function db(): SupabaseClient {
  admin ??= createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false },
  })
  return admin
}

/** true si el intento está permitido. Si la base falla, se niega por seguridad. */
export async function allow(bucket: string, windowSeconds: number, max: number): Promise<boolean> {
  const { data, error } = await db().rpc('hit_rate_limit', { p_bucket: bucket, p_window_seconds: windowSeconds, p_max: max })
  if (error) {
    console.error('rate limit', error)
    return false
  }
  return data === true
}

/** Envuelve el handler: CORS, solo POST, JSON y errores genéricos. */
export function serve(handler: (body: Record<string, unknown>, req: Request) => Promise<Response>) {
  Deno.serve(async (req) => {
    if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
    if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405)
    let body: Record<string, unknown>
    try {
      body = await req.json()
      if (!body || typeof body !== 'object') throw new Error()
    } catch {
      return json({ error: 'bad_request' }, 400)
    }
    try {
      return await handler(body, req)
    } catch (e) {
      console.error(e)
      return json({ error: 'server' }, 500)
    }
  })
}

const enc = new TextEncoder()

function base64url(bytes: Uint8Array): string {
  let s = ''
  for (const b of bytes) s += String.fromCharCode(b)
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

/** Igual que src/lib/token.ts: base64url(HMAC-SHA256(hostSecret, "<channelId>.<nonce>")). */
export async function signToken(hostSecret: string, channelId: string, nonce: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', enc.encode(hostSecret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(`${channelId}.${nonce}`))
  return base64url(new Uint8Array(sig))
}

export function randomHex(bytes: number): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(bytes)), (b) => b.toString(16).padStart(2, '0')).join('')
}

export const CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'
export const CODE_RE = /^[2-9ABCDEFGHJKMNPQRSTUVWXYZ]{5}$/

export function randomCode(): string {
  // Rechazo por módulo para que cada carácter tenga la misma probabilidad.
  const out: string[] = []
  while (out.length < 5) {
    const [b] = crypto.getRandomValues(new Uint8Array(1))
    if (b < 248) out.push(CODE_ALPHABET[b % 31])
  }
  return out.join('')
}
