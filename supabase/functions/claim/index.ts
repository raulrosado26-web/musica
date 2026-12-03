// El cel reclama un código. Si es válido recibe el canal y un token firmado.
// Rate limit por IP para que no se puedan adivinar códigos.
import { CODE_RE, allow, clientIp, db, json, randomHex, serve, signToken } from '../_shared/http.ts'

serve(async (body, req) => {
  const ip = clientIp(req)
  // 10 intentos por minuto y 40 por hora por IP (31^5 ≈ 28 millones de códigos).
  if (!(await allow(`claim:${ip}`, 60, 10)) || !(await allow(`claim-h:${ip}`, 3600, 40))) {
    return json({ error: 'rate_limited' }, 429)
  }

  const code = String(body.code ?? '').toUpperCase().trim()
  if (!CODE_RE.test(code)) return json({ error: 'not_found' }, 404)

  const { data: s, error } = await db()
    .from('sessions')
    .select('id, channel_id, host_secret, lap_name, status, expires_at')
    .eq('code', code)
    .maybeSingle()
  if (error) throw error

  const usable = s && (s.status === 'paired' || (s.status === 'waiting' && Date.parse(s.expires_at) > Date.now()))
  if (!usable) return json({ error: 'not_found' }, 404)

  const now = new Date().toISOString()
  await db()
    .from('sessions')
    .update(s.status === 'waiting' ? { status: 'paired', claimed_at: now, last_claim_at: now } : { last_claim_at: now })
    .eq('id', s.id)

  // Cada cel recibe un nonce distinto; la lap decide si lo deja controlar.
  const nonce = randomHex(12)
  const token = await signToken(s.host_secret, s.channel_id, nonce)
  return json({ channelId: s.channel_id, nonce, token, lapName: s.lap_name })
})
