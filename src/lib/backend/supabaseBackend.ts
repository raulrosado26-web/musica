import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js'
import { FunctionsHttpError } from '@supabase/supabase-js'
import type { ClaimResult, LapSession, Message, SearchResult, SearchType, Track } from '../protocol'
import { type Backend, BackendError, type BackendErrorCode, Emitter, type Link, type LinkStatus } from './types'

async function invoke<T>(client: SupabaseClient, fn: string, body: Record<string, unknown>): Promise<T> {
  let res: { data: T | null; error: unknown }
  try {
    res = await client.functions.invoke<T>(fn, { body })
  } catch {
    throw new BackendError('network')
  }
  if (res.error) {
    if (res.error instanceof FunctionsHttpError) {
      const status = res.error.context.status as number
      let code: BackendErrorCode = 'server'
      try {
        const j = (await res.error.context.json()) as { error?: string }
        if (j.error === 'not_found' || j.error === 'rate_limited' || j.error === 'quota') code = j.error
      } catch {
        /* sin cuerpo JSON */
      }
      if (status === 429) code = 'rate_limited'
      throw new BackendError(code)
    }
    throw new BackendError('network')
  }
  return res.data as T
}

/**
 * Canal de Supabase Realtime con reconexión: si el canal falla o se cierra,
 * se vuelve a abrir con espera creciente, y también al recuperar la red o al
 * volver a la pestaña (los cels suspenden el WebSocket en segundo plano).
 */
class SupabaseLink implements Link {
  private ch: RealtimeChannel | null = null
  private gen = 0
  private closed = false
  private retry = 0
  private retryTimer: ReturnType<typeof setTimeout> | undefined
  private status: LinkStatus = 'connecting'
  private messages = new Emitter<Message>()
  private statuses = new Emitter<LinkStatus>()
  private presence = new Emitter<string[]>()

  private client: SupabaseClient
  private channelId: string
  private presenceKey: string

  constructor(client: SupabaseClient, channelId: string, presenceKey: string) {
    this.client = client
    this.channelId = channelId
    this.presenceKey = presenceKey
    window.addEventListener('online', this.wake)
    document.addEventListener('visibilitychange', this.wake)
    this.open()
  }

  private wake = () => {
    if (this.closed || document.visibilityState === 'hidden') return
    if (this.status !== 'connected') this.reopen(0)
  }

  private setStatus(s: LinkStatus) {
    if (this.status === s) return
    this.status = s
    this.statuses.emit(s)
  }

  private open() {
    const gen = ++this.gen
    const ch = this.client.channel(`musica:${this.channelId}`, {
      config: { broadcast: { self: false, ack: false }, presence: { key: this.presenceKey } },
    })
    this.ch = ch
    ch.on('broadcast', { event: 'm' }, ({ payload }) => {
      if (gen === this.gen) this.messages.emit(payload as Message)
    })
    ch.on('presence', { event: 'sync' }, () => {
      if (gen === this.gen) this.presence.emit(Object.keys(ch.presenceState()))
    })
    ch.subscribe((status) => {
      if (gen !== this.gen || this.closed) return
      if (status === 'SUBSCRIBED') {
        this.retry = 0
        this.setStatus('connected')
        void ch.track({ at: Date.now() })
      } else {
        this.setStatus('reconnecting')
        this.reopen()
      }
    })
  }

  private reopen(delay?: number) {
    clearTimeout(this.retryTimer)
    const wait = delay ?? Math.min(10_000, 1000 * 2 ** this.retry++)
    this.retryTimer = setTimeout(() => {
      if (this.closed) return
      const old = this.ch
      this.gen++ // ignora los avisos del canal viejo
      if (old) void this.client.removeChannel(old)
      this.client.realtime.connect()
      this.open()
    }, wait)
  }

  send(msg: Message) {
    // Si el canal no está unido, supabase-js lo manda por REST.
    void this.ch?.send({ type: 'broadcast', event: 'm', payload: msg })
  }
  onMessage(cb: (m: Message) => void) {
    return this.messages.on(cb)
  }
  onStatus(cb: (s: LinkStatus) => void) {
    cb(this.status)
    return this.statuses.on(cb)
  }
  onPresence(cb: (k: string[]) => void) {
    return this.presence.on(cb)
  }
  close() {
    this.closed = true
    this.gen++
    clearTimeout(this.retryTimer)
    window.removeEventListener('online', this.wake)
    document.removeEventListener('visibilitychange', this.wake)
    if (this.ch) void this.client.removeChannel(this.ch)
  }
}

export function createSupabaseBackend(client: SupabaseClient): Backend {
  return {
    kind: 'supabase',
    async createSession(lapName) {
      const r = await invoke<Omit<LapSession, 'expiresAt'> & { expiresAt: string }>(client, 'create_session', { lapName })
      return { ...r, expiresAt: Date.parse(r.expiresAt) }
    },
    claim(code, deviceName) {
      return invoke<ClaimResult>(client, 'claim', { code, deviceName })
    },
    async search(q: string, type: SearchType) {
      const r = await invoke<{ results: SearchResult[] }>(client, 'search', { q, type })
      return r.results
    },
    async playlistItems(playlistId: string) {
      const r = await invoke<{ tracks: Track[] }>(client, 'search', { playlistId })
      return r.tracks
    },
    connect(channelId, presenceKey) {
      return new SupabaseLink(client, channelId, presenceKey)
    },
  }
}
