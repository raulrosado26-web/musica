/** 3:42 o 1:02:03 */
export function formatDuration(totalSec: number | undefined): string {
  if (totalSec == null || !Number.isFinite(totalSec) || totalSec < 0) return '–:––'
  const s = Math.floor(totalSec)
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const ss = String(s % 60).padStart(2, '0')
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`
}

/** Minutos desde medianoche → "7:00 am" */
export function formatClock(minutes: number): string {
  const m = ((minutes % 1440) + 1440) % 1440
  const h = Math.floor(m / 60)
  const mm = String(m % 60).padStart(2, '0')
  const ap = h < 12 ? 'am' : 'pm'
  const h12 = h % 12 === 0 ? 12 : h % 12
  return `${h12}:${mm} ${ap}`
}

export function minutesNow(d = new Date()): number {
  return d.getHours() * 60 + d.getMinutes()
}

export function pluralCanciones(n: number): string {
  return n === 1 ? '1 canción' : `${n} canciones`
}

/** Carátula a partir del videoId (sin pasar por el reproductor). */
export function thumbnailUrl(videoId: string, size: 'mq' | 'hq' = 'hq'): string {
  return `https://i.ytimg.com/vi/${encodeURIComponent(videoId)}/${size}default.jpg`
}
