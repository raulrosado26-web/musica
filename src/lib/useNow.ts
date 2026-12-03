import { useEffect, useState } from 'react'

/** Fecha actual que se actualiza cada `everyMs` (por defecto, al cambiar el minuto). */
export function useNow(everyMs?: number): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>
    const tick = () => {
      setNow(new Date())
      const wait = everyMs ?? 60_000 - (Date.now() % 60_000) + 50
      t = setTimeout(tick, wait)
    }
    const first = everyMs ?? 60_000 - (Date.now() % 60_000) + 50
    t = setTimeout(tick, first)
    const onVis = () => document.visibilityState === 'visible' && setNow(new Date())
    document.addEventListener('visibilitychange', onVis)
    return () => {
      clearTimeout(t)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [everyMs])
  return now
}
