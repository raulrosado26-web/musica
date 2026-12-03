import { useCallback, useEffect, useRef, useState } from 'react'
import { backend, BackendError, type Link, type LinkStatus } from '../../lib/backend'
import { getLapName } from '../../lib/device'
import type { LapSession, Message, NoticeKind, RemoteState, ThemePref } from '../../lib/protocol'
import { readJson, writeJson } from '../../lib/storage'
import { verifyToken } from '../../lib/token'
import type { PlayerEngine } from '../player/usePlayerEngine'

const STORE_KEY = 'musica.lap.session'

export type Controller = { nonce: string; name: string }

type HostSession = LapSession & {
  everPaired: boolean
  controller: Controller | null
  blocked: string[]
}

export type CreateStatus = 'creating' | 'ready' | 'error'

/**
 * Todo lo que hace la lap con la sesión: crearla, abrir el canal, decidir quién
 * controla, verificar tokens, aplicar comandos y transmitir el estado.
 */
export function useLapHost(engine: PlayerEngine, theme: ThemePref, setTheme: (p: ThemePref) => void, toast: (text: string, tone?: 'ok' | 'warn' | 'info') => void) {
  const [session, setSession] = useState<HostSession | null>(() => {
    const s = readJson<HostSession>(sessionStorage, STORE_KEY)
    return s && (s.everPaired || s.expiresAt > Date.now()) ? s : null
  })
  const [createStatus, setCreateStatus] = useState<CreateStatus>(session ? 'ready' : 'creating')
  const [createError, setCreateError] = useState<string | null>(null)
  const [linkStatus, setLinkStatus] = useState<LinkStatus>('connecting')
  const [presence, setPresence] = useState<string[]>([])
  const [pending, setPending] = useState<Controller | null>(null)

  const linkRef = useRef<Link | null>(null)
  const sessionRef = useRef(session)
  const pendingRef = useRef(pending)
  const presenceRef = useRef(presence)
  const stateRef = useRef<RemoteState | null>(null)
  const version = useRef(0)
  const verified = useRef(new Map<string, string>())

  useEffect(() => {
    sessionRef.current = session
    pendingRef.current = pending
    presenceRef.current = presence
    writeJson(sessionStorage, STORE_KEY, session)
  })

  const update = useCallback((fn: (s: HostSession) => HostSession) => {
    setSession((s) => {
      const next = s ? fn(s) : s
      sessionRef.current = next
      return next
    })
  }, [])

  // ── Crear sesión ────────────────────────────────────────────────────
  const createSession = useCallback(async () => {
    setCreateStatus('creating')
    setCreateError(null)
    setPending(null)
    try {
      const s = await backend.createSession(getLapName())
      verified.current.clear()
      setSession({ ...s, everPaired: false, controller: null, blocked: [] })
      setCreateStatus('ready')
    } catch (e) {
      const code = e instanceof BackendError ? e.code : 'server'
      setCreateError(
        code === 'rate_limited'
          ? 'Pediste demasiados códigos seguidos. Espera un minuto.'
          : code === 'network'
            ? 'Sin conexión con el servidor. Revisa tu internet.'
            : 'No se pudo crear el código. Intenta de nuevo.',
      )
      setCreateStatus('error')
    }
  }, [])

  useEffect(() => {
    if (!sessionRef.current) void createSession()
  }, [createSession])

  // ── Envío ───────────────────────────────────────────────────────────
  const send = useCallback((m: Message) => linkRef.current?.send(m), [])
  const hasRemote = () => presenceRef.current.some((k) => k.startsWith('remote:')) || !!pendingRef.current

  const sendState = useCallback(
    (to?: string) => {
      if (stateRef.current && (to || hasRemote())) send({ t: 'state', to, state: stateRef.current })
    },
    [send],
  )

  // ── Decisiones sobre el controlador ─────────────────────────────────
  const approve = useCallback(
    (c: Controller) => {
      const old = sessionRef.current?.controller
      if (old && old.nonce !== c.nonce) send({ t: 'kicked', nonce: old.nonce, reason: 'replaced' })
      update((s) => ({
        ...s,
        everPaired: true,
        controller: c,
        blocked: old && old.nonce !== c.nonce ? [...s.blocked, old.nonce].slice(-50) : s.blocked,
      }))
      setPending(null)
      send({ t: 'welcome', nonce: c.nonce })
      setTimeout(() => sendState(c.nonce), 50)
    },
    [send, sendState, update],
  )

  const deny = useCallback(() => {
    const p = pendingRef.current
    if (!p) return
    send({ t: 'denied', nonce: p.nonce })
    update((s) => ({ ...s, blocked: [...s.blocked, p.nonce].slice(-50) }))
    setPending(null)
  }, [send, update])

  const kick = useCallback(() => {
    const c = sessionRef.current?.controller
    if (!c) return
    send({ t: 'kicked', nonce: c.nonce, reason: 'kicked' })
    update((s) => ({ ...s, controller: null, blocked: [...s.blocked, c.nonce].slice(-50) }))
    toast(`Desconectaste a ${c.name}.`, 'info')
  }, [send, toast, update])

  // ── Mensajes entrantes ──────────────────────────────────────────────
  const handle = useCallback(
    (m: Message) => {
      const s = sessionRef.current
      if (!s || !('token' in m)) return
      const ok = () => {
        if (verified.current.get(m.nonce) === m.token) return true
        const valid = verifyToken(s.hostSecret, s.channelId, m.nonce, m.token)
        if (valid) verified.current.set(m.nonce, m.token)
        return valid
      }
      if (!ok()) return // token inválido: se ignora
      const isController = s.controller?.nonce === m.nonce

      switch (m.t) {
        case 'hello': {
          const name = String(m.deviceName || 'Cel').slice(0, 40)
          if (s.blocked.includes(m.nonce)) send({ t: 'kicked', nonce: m.nonce, reason: 'kicked' })
          else if (isController) {
            send({ t: 'welcome', nonce: m.nonce })
            sendState(m.nonce)
          } else if (!s.controller && !s.everPaired) approve({ nonce: m.nonce, name })
          else {
            setPending({ nonce: m.nonce, name })
            send({ t: 'waiting', nonce: m.nonce })
          }
          break
        }
        case 'cmd':
          if (!isController || !m.command) return
          if (m.command.type === 'theme') setTheme(m.command.pref)
          else engine.command(m.command)
          break
        case 'sync':
          if (isController) sendState(m.nonce)
          break
        case 'bye':
          if (isController) {
            update((x) => ({ ...x, controller: null }))
            toast(`${s.controller?.name ?? 'El cel'} se desconectó.`, 'info')
          } else if (pendingRef.current?.nonce === m.nonce) setPending(null)
          break
      }
    },
    [approve, engine, send, sendState, setTheme, toast, update],
  )

  const handleRef = useRef(handle)
  useEffect(() => {
    handleRef.current = handle
  }, [handle])

  // ── Canal ───────────────────────────────────────────────────────────
  const channelId = session?.channelId
  useEffect(() => {
    if (!channelId) return
    const link = backend.connect(channelId, 'lap')
    linkRef.current = link
    const offs = [
      link.onMessage((m) => handleRef.current(m)),
      link.onStatus((st) => {
        setLinkStatus(st)
        if (st === 'connected') setTimeout(() => sendState(), 300)
      }),
      link.onPresence(setPresence),
    ]
    return () => {
      offs.forEach((off) => off())
      link.close()
      linkRef.current = null
    }
  }, [channelId, sendState])

  // ── Estado transmitido ──────────────────────────────────────────────
  const { model } = engine
  const full = {
    lapName: session?.lapName ?? 'Lap',
    current: model.current,
    queue: model.queue,
    shuffle: model.shuffle,
    repeat: model.repeat,
    volume: model.volume,
    playing: engine.isPlaying,
    theme,
    needsUnlock: engine.needsUnlock,
  }
  const sig = JSON.stringify(full)
  useEffect(() => {
    version.current++
    stateRef.current = { ...full, v: version.current, positionSec: engine.position, durationSec: engine.duration }
    sendState()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig])

  const posRef = useRef({ p: engine.position, d: engine.duration })
  useEffect(() => {
    posRef.current = { p: engine.position, d: engine.duration }
    if (stateRef.current) {
      stateRef.current.positionSec = engine.position
      stateRef.current.durationSec = engine.duration
    }
  }, [engine.position, engine.duration])

  useEffect(() => {
    const iv = setInterval(() => {
      const st = stateRef.current
      if (!st || !hasRemote()) return
      send({ t: 'tick', tick: { v: st.v, positionSec: posRef.current.p, durationSec: posRef.current.d, playing: st.playing, volume: st.volume } })
    }, 1000)
    return () => clearInterval(iv)
  }, [send])

  const notice = useCallback(
    (kind: NoticeKind, text: string) => {
      send({ t: 'notice', kind, text })
    },
    [send],
  )

  // ── Presencia del controlador (con margen para parpadeos) ───────────
  const controller = session?.controller ?? null
  const rawOnline = !!controller && presence.includes(`remote:${controller.nonce}`)
  const [controllerOnline, setControllerOnline] = useState(rawOnline)
  useEffect(() => {
    if (rawOnline) {
      setControllerOnline(true)
      return
    }
    const t = setTimeout(() => setControllerOnline(false), 4000)
    return () => clearTimeout(t)
  }, [rawOnline])

  return {
    session,
    createStatus,
    createError,
    createSession,
    linkStatus,
    controller,
    controllerOnline,
    pending,
    approve,
    deny,
    kick,
    notice,
  }
}
