// Crea una sesión para la lap: código de 5 caracteres, canal secreto y el
// secreto con el que se firman los tokens de los cels.
import { allow, clientIp, db, json, randomCode, randomHex, serve } from '../_shared/http.ts'

const TTL_MS = 5 * 60_000

serve(async (body, req) => {
  const ip = clientIp(req)
  if (!(await allow(`create:${ip}`, 3600, 60))) return json({ error: 'rate_limited' }, 429)

  const lapName = String(body.lapName ?? 'Lap').replace(/\s+/g, ' ').trim().slice(0, 40) || 'Lap'
  const hostSecret = randomHex(32)
  const expiresAt = new Date(Date.now() + TTL_MS).toISOString()

  // Limpieza ocasional (1 de cada 20 llamadas).
  if (Math.random() < 0.05) await db().rpc('cleanup_old')

  for (let i = 0; i < 6; i++) {
    const code = randomCode()
    const { data, error } = await db()
      .from('sessions')
      .insert({ code, host_secret: hostSecret, lap_name: lapName, expires_at: expiresAt })
      .select('code, channel_id')
      .single()
    if (!error && data) {
      return json({ code: data.code, channelId: data.channel_id, hostSecret, expiresAt, lapName })
    }
    if (error?.code !== '23505') throw error // 23505 = código repetido: se intenta otro
  }
  return json({ error: 'server' }, 500)
})
