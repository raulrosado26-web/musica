import type { ThemePref } from '../../lib/protocol'
import { minutesNow } from '../../lib/format'

export const THEME_KEY = 'musica.theme'
export const DEFAULT_THEME: ThemePref = { mode: 'auto', from: 7 * 60, to: 18 * 60 }

export function isValidPref(p: unknown): p is ThemePref {
  if (!p || typeof p !== 'object') return false
  const t = p as ThemePref
  const okMin = (n: unknown) => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n < 1440 && n % 30 === 0
  return (t.mode === 'dark' || t.mode === 'light' || t.mode === 'auto') && okMin(t.from) && okMin(t.to) && t.from !== t.to
}

/** ¿El minuto `now` cae dentro del tramo claro? Soporta horarios que cruzan la medianoche. */
export function inLightWindow(now: number, from: number, to: number): boolean {
  return from < to ? now >= from && now < to : now >= from || now < to
}

export function resolveTheme(pref: ThemePref, now = minutesNow()): 'light' | 'dark' {
  if (pref.mode !== 'auto') return pref.mode
  return inLightWindow(now, pref.from, pref.to) ? 'light' : 'dark'
}

/** Milisegundos hasta el siguiente cambio de tema (inicio o fin del tramo claro). */
export function msUntilNextSwitch(pref: ThemePref, d = new Date()): number | null {
  if (pref.mode !== 'auto') return null
  const nowMs = (d.getHours() * 60 + d.getMinutes()) * 60_000 + d.getSeconds() * 1000 + d.getMilliseconds()
  const dist = (m: number) => {
    const t = m * 60_000
    return t > nowMs ? t - nowMs : t + 86_400_000 - nowMs
  }
  return Math.min(dist(pref.from), dist(pref.to))
}

/** Sube o baja 30 min; no deja que "desde" y "hasta" queden iguales. */
export function stepMinutes(pref: ThemePref, key: 'from' | 'to', delta: number): ThemePref {
  const v = (pref[key] + delta + 1440) % 1440
  const other = key === 'from' ? pref.to : pref.from
  if (v === other) return pref
  return { ...pref, [key]: v }
}
