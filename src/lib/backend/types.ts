import type { ClaimResult, LapSession, Message, SearchResult, SearchType, Track } from '../protocol'

export type LinkStatus = 'connecting' | 'connected' | 'reconnecting'

/** Conexión en tiempo real a un canal (Broadcast + Presence). */
export interface Link {
  send(msg: Message): void
  onMessage(cb: (msg: Message) => void): () => void
  onStatus(cb: (s: LinkStatus) => void): () => void
  /** Llaves de presencia de quienes están conectados al canal. */
  onPresence(cb: (keys: string[]) => void): () => void
  close(): void
}

export type BackendErrorCode = 'not_found' | 'rate_limited' | 'quota' | 'network' | 'server'

export class BackendError extends Error {
  code: BackendErrorCode
  constructor(code: BackendErrorCode, message?: string) {
    super(message ?? code)
    this.code = code
  }
}

export interface Backend {
  kind: 'supabase' | 'local'
  createSession(lapName: string): Promise<LapSession>
  claim(code: string, deviceName: string): Promise<ClaimResult>
  search(q: string, type: SearchType): Promise<SearchResult[]>
  playlistItems(playlistId: string): Promise<Track[]>
  connect(channelId: string, presenceKey: string): Link
}

/** Base con el manejo de suscriptores que comparten las dos implementaciones. */
export class Emitter<T> {
  private subs = new Set<(v: T) => void>()
  on(cb: (v: T) => void) {
    this.subs.add(cb)
    return () => void this.subs.delete(cb)
  }
  emit(v: T) {
    for (const cb of [...this.subs]) cb(v)
  }
}
