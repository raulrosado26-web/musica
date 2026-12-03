import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { ThemePref } from '../../lib/protocol'
import { readJson, writeJson } from '../../lib/storage'
import { DEFAULT_THEME, THEME_KEY, isValidPref, msUntilNextSwitch, resolveTheme } from './theme'

type ThemeCtx = {
  pref: ThemePref
  resolved: 'light' | 'dark'
  setPref: (p: ThemePref) => void
}

const Ctx = createContext<ThemeCtx | null>(null)

const META_COLORS = { light: '#F6F4EF', dark: '#121317' }

function loadPref(): ThemePref {
  const p = readJson<ThemePref>(localStorage, THEME_KEY)
  return isValidPref(p) ? p : DEFAULT_THEME
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [pref, setPrefState] = useState<ThemePref>(loadPref)
  const [resolved, setResolved] = useState(() => resolveTheme(pref))

  const setPref = useCallback((p: ThemePref) => {
    if (!isValidPref(p)) return
    setPrefState((old) => (old.mode === p.mode && old.from === p.from && old.to === p.to ? old : p))
    writeJson(localStorage, THEME_KEY, p)
  }, [])

  // Recalcula al cambiar la preferencia, justo al llegar la hora del cambio,
  // cada minuto por si el reloj se movió y al volver a la pestaña o despertar.
  useEffect(() => {
    const update = () => setResolved(resolveTheme(pref))
    update()
    let t: ReturnType<typeof setTimeout> | undefined
    const schedule = () => {
      const ms = msUntilNextSwitch(pref)
      if (ms == null) return
      t = setTimeout(() => {
        update()
        schedule()
      }, ms + 250)
    }
    schedule()
    const iv = setInterval(update, 60_000)
    const onVis = () => document.visibilityState === 'visible' && update()
    document.addEventListener('visibilitychange', onVis)
    return () => {
      clearTimeout(t)
      clearInterval(iv)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [pref])

  useEffect(() => {
    document.documentElement.dataset.theme = resolved
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', META_COLORS[resolved])
  }, [resolved])

  // Otra pestaña cambió el tema (p. ej. lap y cel en el modo demo).
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === THEME_KEY) setPrefState(loadPref())
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const value = useMemo(() => ({ pref, resolved, setPref }), [pref, resolved, setPref])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useTheme(): ThemeCtx {
  const c = useContext(Ctx)
  if (!c) throw new Error('useTheme fuera de ThemeProvider')
  return c
}
