// ── Limpieza de títulos ───────────────────────────────────────────────
const ENTITIES: Record<string, string> = { '&amp;': '&', '&quot;': '"', '&#39;': "'", '&lt;': '<', '&gt;': '>', '&apos;': "'" }
export const decode = (s: string) => s.replace(/&(amp|quot|#39|lt|gt|apos);/g, (m) => ENTITIES[m] ?? m).replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))

const NOISE =
  /\s*[([](?:[^)\]]*?\b(?:official|oficial|video|vídeo|videoclip|lyrics?|letra|audio|visualizer|visualiser|hd|hq|4k|mv|en vivo|live|remaster(?:ed)?)\b[^)\]]*)[)\]]/gi

export function cleanChannel(c: string) {
  return c.replace(/\s*-\s*Topic$/i, '').replace(/VEVO$/i, '').replace(/\s+Official$/i, '').trim()
}

export function splitTitle(rawTitle: string, channel: string): { title: string; artist: string } {
  const t = decode(rawTitle).replace(NOISE, '').replace(/\s{2,}/g, ' ').trim()
  const ch = cleanChannel(decode(channel))
  const m = t.match(/^(.+?)\s+[-–—]\s+(.+)$/)
  if (m) return { artist: m[1].trim(), title: m[2].replace(/^["“]|["”]$/g, '').trim() }
  return { title: t, artist: ch }
}

export function isoDuration(iso?: string): number | undefined {
  const m = iso?.match(/^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/)
  if (!m) return undefined
  const [, d, h, mi, s] = m.map((x) => Number(x ?? 0))
  return d * 86400 + h * 3600 + mi * 60 + s
}
