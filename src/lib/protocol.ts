/**
 * Contrato de mensajes entre la lap (fuente de verdad) y el cel (solo comandos).
 *
 * Canal Realtime: "musica:<channelId>". channelId es un UUID aleatorio que solo
 * conocen la lap y los cels que reclamaron el código, y cada comando lleva un
 * token firmado por la sesión que la lap verifica.
 */

export type Track = {
  videoId: string
  title: string
  artist: string
  album?: string
  durationSec?: number
}

export type QueueItem = Track & { uid: string }

export type RepeatMode = 'off' | 'all' | 'one'

export type ThemeMode = 'dark' | 'light' | 'auto'
/** from/to: minutos desde la medianoche en que empieza y termina el modo claro. */
export type ThemePref = { mode: ThemeMode; from: number; to: number }

/** Estado completo que la lap manda cuando algo cambia (y cuando el cel lo pide). */
export type RemoteState = {
  v: number
  lapName: string
  current: QueueItem | null
  queue: QueueItem[]
  shuffle: boolean
  repeat: RepeatMode
  volume: number // 0–100
  playing: boolean
  positionSec: number
  durationSec: number
  theme: ThemePref
  /** La lap todavía no ha recibido una interacción y el navegador no deja sonar audio. */
  needsUnlock: boolean
}

/** Latido que la lap manda cada segundo. Si v no coincide, el cel pide "sync". */
export type Tick = Pick<RemoteState, 'v' | 'positionSec' | 'durationSec' | 'playing' | 'volume'>

/** Comandos que manda el cel. */
export type Command =
  | { type: 'play' }
  | { type: 'pause' }
  | { type: 'next' }
  | { type: 'prev' }
  | { type: 'seek'; positionSec: number }
  | { type: 'volume'; volume: number }
  | { type: 'enqueue'; tracks: Track[] }
  | { type: 'playNow'; tracks: Track[] }
  | { type: 'removeFromQueue'; uid: string }
  | { type: 'reorder'; uid: string; toIndex: number }
  | { type: 'shuffle'; on: boolean }
  | { type: 'repeat'; mode: RepeatMode }
  | { type: 'theme'; pref: ThemePref }

export type NoticeKind = 'unavailable' | 'autoplay' | 'info'

/** Mensajes del canal. Todos viajan en un solo evento de Broadcast ("m"). */
export type Message =
  // cel → lap
  | { t: 'hello'; nonce: string; token: string; deviceName: string }
  | { t: 'cmd'; nonce: string; token: string; command: Command }
  | { t: 'sync'; nonce: string; token: string }
  | { t: 'bye'; nonce: string; token: string }
  // lap → cel
  | { t: 'welcome'; nonce: string }
  | { t: 'waiting'; nonce: string }
  | { t: 'denied'; nonce: string }
  | { t: 'kicked'; nonce: string; reason?: 'kicked' | 'replaced' }
  | { t: 'state'; to?: string; state: RemoteState }
  | { t: 'tick'; tick: Tick }
  | { t: 'notice'; kind: NoticeKind; text: string }

export type SearchType = 'songs' | 'albums' | 'playlists'

export type SearchResult =
  | { kind: 'video'; track: Track }
  | { kind: 'playlist'; playlistId: string; title: string; channel: string; thumbnail: string; isAlbum: boolean }

/** Lo que la lap recibe al crear una sesión. hostSecret nunca sale de la lap. */
export type LapSession = {
  code: string
  channelId: string
  hostSecret: string
  expiresAt: number // epoch ms
  lapName: string
}

/** Lo que el cel recibe al reclamar el código. */
export type ClaimResult = {
  channelId: string
  nonce: string
  token: string
  lapName: string
}
