import { useEffect, useRef, useState } from 'react'
import type { RemoteState } from '../../lib/protocol'

/** Avance interpolado entre latidos para que la barra se mueva suave. */
export function useInterpolatedPosition(state: RemoteState | null, receivedAt: number): number {
  const [, force] = useState(0)
  const playing = !!state?.playing
  useEffect(() => {
    if (!playing) return
    const iv = setInterval(() => force((n) => n + 1), 250)
    return () => clearInterval(iv)
  }, [playing])
  if (!state) return 0
  const extra = playing ? (Date.now() - receivedAt) / 1000 : 0
  const pos = state.positionSec + Math.min(extra, 5)
  return state.durationSec > 0 ? Math.min(pos, state.durationSec) : pos
}

/**
 * Valor optimista: muestra lo que tocó el usuario hasta que la lap lo confirme
 * (o pasen 2 s), para que los botones respondan al instante.
 */
export function useOptimistic<T>(remote: T): [T, (v: T) => void] {
  const [local, setLocal] = useState<{ v: T; at: number } | null>(null)
  const remoteRef = useRef(remote)
  useEffect(() => {
    remoteRef.current = remote
    if (local && Object.is(local.v, remote)) setLocal(null)
  }, [remote, local])
  useEffect(() => {
    if (!local) return
    const t = setTimeout(() => setLocal(null), 2000)
    return () => clearTimeout(t)
  }, [local])
  return [local ? local.v : remote, (v: T) => setLocal({ v, at: Date.now() })]
}
