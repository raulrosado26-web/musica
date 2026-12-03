import type { QueueItem, RepeatMode, Track } from '../../lib/protocol'
import { randomId } from '../../lib/token'

/**
 * Modelo de reproducción de la lap (fuente de verdad). Es un reductor puro:
 * el efecto que habla con el IFrame Player reacciona a `loadId`, `playing` y `volume`.
 */
export type PlayerModel = {
  current: QueueItem | null
  queue: QueueItem[]
  /** Ya sonaron, la más reciente al final. Sirve para "anterior" y para repetir todo. */
  history: QueueItem[]
  shuffle: boolean
  repeat: RepeatMode
  volume: number
  /** Lo que se quiere: sonando o en pausa. */
  playing: boolean
  /** Cambia cada vez que hay que cargar `current` en el reproductor. */
  loadId: number
  /** Segundo en el que debe empezar la próxima carga. */
  startAt: number
}

export type ModelAction =
  | { type: 'enqueue'; tracks: Track[] }
  | { type: 'playNow'; tracks: Track[] }
  | { type: 'remove'; uid: string }
  | { type: 'reorder'; uid: string; toIndex: number }
  | { type: 'next' }
  | { type: 'prev' }
  | { type: 'ended' }
  | { type: 'setPlaying'; playing: boolean }
  | { type: 'setVolume'; volume: number }
  | { type: 'setShuffle'; on: boolean }
  | { type: 'setRepeat'; mode: RepeatMode }

const HISTORY_MAX = 100
const QUEUE_MAX = 500

export const initialModel: PlayerModel = {
  current: null,
  queue: [],
  history: [],
  shuffle: false,
  repeat: 'off',
  volume: 70,
  playing: false,
  loadId: 0,
  startAt: 0,
}

export function toItem(t: Track): QueueItem {
  return {
    videoId: String(t.videoId),
    title: String(t.title ?? '').slice(0, 300),
    artist: String(t.artist ?? '').slice(0, 200),
    album: t.album ? String(t.album).slice(0, 200) : undefined,
    durationSec: typeof t.durationSec === 'number' ? t.durationSec : undefined,
    uid: randomId(8),
  }
}

export function isValidTrack(t: unknown): t is Track {
  if (!t || typeof t !== 'object') return false
  const x = t as Track
  return typeof x.videoId === 'string' && /^[\w-]{6,20}$/.test(x.videoId) && typeof x.title === 'string'
}

function shuffled<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

function pushHistory(history: QueueItem[], item: QueueItem | null): QueueItem[] {
  if (!item) return history
  return [...history, item].slice(-HISTORY_MAX)
}

/** Avanza a la siguiente. `auto` = terminó sola (respeta repetir una). */
function advance(s: PlayerModel, auto: boolean): PlayerModel {
  if (auto && s.repeat === 'one' && s.current) {
    return { ...s, playing: true, loadId: s.loadId + 1, startAt: 0 }
  }
  if (s.queue.length > 0) {
    const [next, ...rest] = s.queue
    return { ...s, history: pushHistory(s.history, s.current), current: next, queue: rest, playing: true, loadId: s.loadId + 1, startAt: 0 }
  }
  // Se acabó la cola.
  if (s.repeat === 'all') {
    const all = [...s.history, ...(s.current ? [s.current] : [])]
    if (all.length > 0) {
      const order = s.shuffle ? shuffled(all) : all
      const [first, ...rest] = order
      return { ...s, history: [], current: first, queue: rest, playing: true, loadId: s.loadId + 1, startAt: 0 }
    }
  }
  if (auto) return { ...s, playing: false }
  return s
}

export function reducer(s: PlayerModel, a: ModelAction): PlayerModel {
  switch (a.type) {
    case 'enqueue': {
      const items = a.tracks.filter(isValidTrack).map(toItem)
      if (!items.length) return s
      if (!s.current) {
        const [first, ...rest] = items
        return { ...s, current: first, queue: [...s.queue, ...rest].slice(0, QUEUE_MAX), playing: true, loadId: s.loadId + 1, startAt: 0 }
      }
      let queue = [...s.queue]
      for (const it of items) {
        if (s.shuffle && queue.length) queue.splice(Math.floor(Math.random() * (queue.length + 1)), 0, it)
        else queue.push(it)
      }
      queue = queue.slice(0, QUEUE_MAX)
      return { ...s, queue }
    }
    case 'playNow': {
      const items = a.tracks.filter(isValidTrack).map(toItem)
      if (!items.length) return s
      const [first, ...rest] = items
      return {
        ...s,
        history: pushHistory(s.history, s.current),
        current: first,
        queue: [...rest, ...s.queue].slice(0, QUEUE_MAX),
        playing: true,
        loadId: s.loadId + 1,
        startAt: 0,
      }
    }
    case 'remove':
      return { ...s, queue: s.queue.filter((q) => q.uid !== a.uid) }
    case 'reorder': {
      const from = s.queue.findIndex((q) => q.uid === a.uid)
      if (from < 0) return s
      const to = Math.max(0, Math.min(s.queue.length - 1, Math.floor(a.toIndex)))
      if (from === to) return s
      const queue = [...s.queue]
      const [moved] = queue.splice(from, 1)
      queue.splice(to, 0, moved)
      return { ...s, queue }
    }
    case 'next':
      return advance(s, false)
    case 'ended':
      return advance(s, true)
    case 'prev': {
      if (!s.history.length) return { ...s, loadId: s.loadId + 1, startAt: 0, playing: s.current ? true : s.playing }
      const prev = s.history[s.history.length - 1]
      return {
        ...s,
        history: s.history.slice(0, -1),
        current: prev,
        queue: s.current ? [s.current, ...s.queue] : s.queue,
        playing: true,
        loadId: s.loadId + 1,
        startAt: 0,
      }
    }
    case 'setPlaying': {
      if (a.playing && !s.current) return advance(s, false)
      return s.playing === a.playing ? s : { ...s, playing: a.playing }
    }
    case 'setVolume': {
      const v = Math.max(0, Math.min(100, Math.round(a.volume)))
      return v === s.volume ? s : { ...s, volume: v }
    }
    case 'setShuffle':
      if (a.on === s.shuffle) return s
      return { ...s, shuffle: a.on, queue: a.on ? shuffled(s.queue) : s.queue }
    case 'setRepeat':
      return a.mode === s.repeat ? s : { ...s, repeat: a.mode }
  }
}
