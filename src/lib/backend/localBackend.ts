import type { ClaimResult, LapSession, Message } from '../protocol'
import { readJson, writeJson } from '../storage'
import { randomCode, randomId, randomUuid, signToken } from '../token'
import { DEMO_PLAYLIST_ID, DEMO_TRACKS, demoSearch } from './demoTracks'
import { type Backend, BackendError, Emitter, type Link, type LinkStatus } from './types'

/**
 * Modo demo: sin Supabase. Las sesiones viven en localStorage y el canal es un
 * BroadcastChannel, así que lap y cel deben ser pestañas del MISMO navegador.
 * Sirve para probar la interfaz y la lógica sin cuentas ni claves.
 */

const SESSIONS_KEY = 'musica.demo.sessions'
type StoredSession = LapSession & { status: 'waiting' | 'paired' }

const PRESENCE_EVERY = 1500
const PRESENCE_TTL = 4500

type Envelope = { kind: 'msg'; msg: Message } | { kind: 'ping'; key: string } | { kind: 'leave'; key: string }

class LocalLink implements Link {
  private bc: BroadcastChannel
  private peers = new Map<string, number>()
  private timer: ReturnType<typeof setInterval>
  private messages = new Emitter<Message>()
  private statuses = new Emitter<LinkStatus>()
  private presence = new Emitter<string[]>()
  private lastKeys = ''

  private key: string

  constructor(channelId: string, key: string) {
    this.key = key
    this.bc = new BroadcastChannel(`musica:${channelId}`)
    this.bc.onmessage = (e: MessageEvent<Envelope>) => {
      const d = e.data
      if (d.kind === 'msg') this.messages.emit(d.msg)
      else if (d.kind === 'ping') this.peers.set(d.key, Date.now())
      else this.peers.delete(d.key)
      if (d.kind !== 'msg') this.emitPresence()
    }
    this.timer = setInterval(() => {
      this.ping()
      this.emitPresence()
    }, PRESENCE_EVERY)
    this.ping()
    window.addEventListener('pagehide', this.leave)
  }

  private ping() {
    this.bc.postMessage({ kind: 'ping', key: this.key } satisfies Envelope)
  }
  private leave = () => {
    this.bc.postMessage({ kind: 'leave', key: this.key } satisfies Envelope)
  }
  private emitPresence() {
    const now = Date.now()
    for (const [k, at] of this.peers) if (now - at > PRESENCE_TTL) this.peers.delete(k)
    const keys = [this.key, ...this.peers.keys()].sort()
    const sig = keys.join('|')
    if (sig !== this.lastKeys) {
      this.lastKeys = sig
      this.presence.emit(keys)
    }
  }

  send(msg: Message) {
    this.bc.postMessage({ kind: 'msg', msg } satisfies Envelope)
  }
  onMessage(cb: (m: Message) => void) {
    return this.messages.on(cb)
  }
  onStatus(cb: (s: LinkStatus) => void) {
    cb('connected')
    return this.statuses.on(cb)
  }
  onPresence(cb: (k: string[]) => void) {
    const off = this.presence.on(cb)
    this.lastKeys = ''
    this.emitPresence()
    return off
  }
  close() {
    clearInterval(this.timer)
    this.leave()
    window.removeEventListener('pagehide', this.leave)
    this.bc.close()
  }
}

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms))
const attempts: number[] = []

export function createLocalBackend(): Backend {
  const load = () => readJson<Record<string, StoredSession>>(localStorage, SESSIONS_KEY) ?? {}
  const save = (s: Record<string, StoredSession>) => writeJson(localStorage, SESSIONS_KEY, s)

  return {
    kind: 'local',
    async createSession(lapName) {
      await delay(150)
      const sessions = load()
      const now = Date.now()
      for (const [k, s] of Object.entries(sessions)) if (s.expiresAt < now - 86_400_000) delete sessions[k]
      let code = randomCode()
      while (sessions[code]) code = randomCode()
      const session: LapSession = {
        code,
        channelId: randomUuid(),
        hostSecret: randomId(32),
        expiresAt: now + 5 * 60_000,
        lapName,
      }
      sessions[code] = { ...session, status: 'waiting' }
      save(sessions)
      return session
    },
    async claim(code) {
      await delay(200)
      const now = Date.now()
      while (attempts.length && now - attempts[0] > 60_000) attempts.shift()
      if (attempts.length >= 10) throw new BackendError('rate_limited')
      attempts.push(now)
      const sessions = load()
      const s = sessions[code]
      if (!s || (s.status === 'waiting' && s.expiresAt < now)) throw new BackendError('not_found')
      s.status = 'paired'
      save(sessions)
      const nonce = randomId(12)
      const result: ClaimResult = {
        channelId: s.channelId,
        nonce,
        token: signToken(s.hostSecret, s.channelId, nonce),
        lapName: s.lapName,
      }
      return result
    },
    async search(q, type) {
      await delay(250)
      return demoSearch(q, type)
    },
    async playlistItems(id) {
      await delay(200)
      if (id !== DEMO_PLAYLIST_ID) throw new BackendError('not_found')
      return DEMO_TRACKS
    },
    connect(channelId, presenceKey) {
      return new LocalLink(channelId, presenceKey)
    },
  }
}
