import { useCallback, useEffect, useRef, useState } from 'react'
import { backend, BackendError, type Link, type LinkStatus } from '../../lib/backend'
import { getDeviceName } from '../../lib/device'
import type { ClaimResult, Command, Message, NoticeKind, RemoteState } from '../../lib/protocol'
import { readJson, writeJson } from '../../lib/storage'

export type RemotePhase = 'claiming' | 'claim_error' | 'connecting' | 'waiting' | 'connected' | 'denied' | 'kicked' | 'replaced' | 'left'
export type ClaimErrorCode = 'not_found' | 'rate_limited' | 'network' | 'server'

type Creds = ClaimResult & { deviceName: string }
const credsKey = (code: string) => `musica.remote.${code}`

/**
 * Control remoto: reclama el código (una vez; el token se guarda para
 * reconectar sin volver a escanear), se une al canal y manda comandos.
 */
export function useRemote(code: string, onNotice: (kind: NoticeKind, text: string) => void) {
  const [creds, setCreds] = useState<Creds | null>(() => readJson<Creds>(localStorage, credsKey(code)))
  const [phase, setPhase] = useState<RemotePhase>(creds ? 'connecting' : 'claiming')
  const [claimError, setClaimError] = useState<ClaimErrorCode | null>(null)
  const [linkStatus, setLinkStatus] = useState<LinkStatus>('connecting')
  const [lapOnline, setLapOnline] = useState(false)
  const [state, setState] = useState<RemoteState | null>(null)
  const [receivedAt, setReceivedAt] = useState(0)

  const linkRef = useRef<Link | null>(null)
  const phaseRef = useRef(phase)
  const stateRef = useRef(state)
  const noticeRef = useRef(onNotice)
  const lastSync = useRef(0)
  useEffect(() => {
    phaseRef.current = phase
    stateRef.current = state
    noticeRef.current = onNotice
  })

  const saveCreds = useCallback(
    (c: Creds | null) => {
      writeJson(localStorage, credsKey(code), c)
      setCreds(c)
    },
    [code],
  )

  // ── Reclamar el código ──────────────────────────────────────────────
  const claim = useCallback(async () => {
    setPhase('claiming')
    setClaimError(null)
    setState(null)
    try {
      const deviceName = await getDeviceName()
      const r = await backend.claim(code, deviceName)
      saveCreds({ ...r, deviceName })
      setPhase('connecting')
    } catch (e) {
      const c = e instanceof BackendError ? e.code : 'network'
      setClaimError(c === 'quota' ? 'server' : c)
      setPhase('claim_error')
    }
  }, [code, saveCreds])

  useEffect(() => {
    if (!readJson<Creds>(localStorage, credsKey(code))) void claim()
  }, [claim, code])

  // ── Canal ───────────────────────────────────────────────────────────
  const sendRaw = useCallback((m: Message) => linkRef.current?.send(m), [])
  const credsRef = useRef(creds)
  useEffect(() => {
    credsRef.current = creds
  }, [creds])

  const hello = useCallback(() => {
    const c = credsRef.current
    if (c) sendRaw({ t: 'hello', nonce: c.nonce, token: c.token, deviceName: c.deviceName })
  }, [sendRaw])

  const requestSync = useCallback(() => {
    const c = credsRef.current
    if (!c || Date.now() - lastSync.current < 1500) return
    lastSync.current = Date.now()
    sendRaw({ t: 'sync', nonce: c.nonce, token: c.token })
  }, [sendRaw])

  const endWith = useCallback(
    (p: RemotePhase) => {
      saveCreds(null)
      setPhase(p)
    },
    [saveCreds],
  )

  const channelId = creds?.channelId
  const nonce = creds?.nonce
  useEffect(() => {
    if (!channelId || !nonce) return
    const link = backend.connect(channelId, `remote:${nonce}`)
    linkRef.current = link
    const offs = [
      link.onStatus((st) => {
        setLinkStatus(st)
        if (st === 'connected') setTimeout(hello, 200)
      }),
      link.onPresence((keys) => setLapOnline(keys.includes('lap'))),
      link.onMessage((m) => {
        switch (m.t) {
          case 'welcome':
            if (m.nonce === nonce) setPhase('connected')
            break
          case 'waiting':
            if (m.nonce === nonce) setPhase('waiting')
            break
          case 'denied':
            if (m.nonce === nonce) endWith('denied')
            break
          case 'kicked':
            if (m.nonce === nonce) endWith(m.reason === 'replaced' ? 'replaced' : 'kicked')
            break
          case 'state':
            if (!m.to || m.to === nonce) {
              setState(m.state)
              setReceivedAt(Date.now())
            }
            break
          case 'tick': {
            const s = stateRef.current
            if (phaseRef.current !== 'connected') break
            if (!s || s.v !== m.tick.v) requestSync()
            else {
              setState({ ...s, ...m.tick })
              setReceivedAt(Date.now())
            }
            break
          }
          case 'notice':
            if (phaseRef.current === 'connected') noticeRef.current(m.kind, m.text)
            break
        }
      }),
    ]
    return () => {
      offs.forEach((off) => off())
      link.close()
      linkRef.current = null
    }
  }, [channelId, nonce, hello, requestSync, endWith])

  // Reintenta el saludo mientras esperamos respuesta de la lap.
  useEffect(() => {
    if (phase !== 'connecting' && phase !== 'waiting') return
    const iv = setInterval(hello, 3000)
    return () => clearInterval(iv)
  }, [phase, hello])

  // Si la lap vuelve a aparecer (recargó o se reconectó), saluda y pide el estado.
  useEffect(() => {
    if (lapOnline && phaseRef.current === 'connected') {
      hello()
      requestSync()
    }
  }, [lapOnline, hello, requestSync])

  // ── Acciones ────────────────────────────────────────────────────────
  const send = useCallback(
    (command: Command) => {
      const c = credsRef.current
      if (c && phaseRef.current === 'connected') sendRaw({ t: 'cmd', nonce: c.nonce, token: c.token, command })
    },
    [sendRaw],
  )

  const disconnect = useCallback(() => {
    const c = credsRef.current
    if (c) sendRaw({ t: 'bye', nonce: c.nonce, token: c.token })
    setTimeout(() => endWith('left'), 150)
  }, [endWith, sendRaw])

  return {
    phase,
    claimError,
    claim,
    linkStatus,
    lapOnline,
    state,
    receivedAt,
    lapName: creds?.lapName ?? state?.lapName ?? 'la lap',
    send,
    disconnect,
  }
}

export type Remote = ReturnType<typeof useRemote>
