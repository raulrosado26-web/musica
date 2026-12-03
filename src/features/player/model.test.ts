import { describe, expect, it } from 'vitest'
import type { Track } from '../../lib/protocol'
import { type PlayerModel, initialModel, reducer } from './model'

const t = (n: number): Track => ({ videoId: `video${n}xx`, title: `Canción ${n}`, artist: 'Artista' })
const titles = (s: PlayerModel) => s.queue.map((q) => q.title)
const run = (s: PlayerModel, ...actions: Parameters<typeof reducer>[1][]) => actions.reduce(reducer, s)

describe('cola', () => {
  it('la primera canción agregada empieza a sonar', () => {
    const s = run(initialModel, { type: 'enqueue', tracks: [t(1), t(2)] })
    expect(s.current?.title).toBe('Canción 1')
    expect(titles(s)).toEqual(['Canción 2'])
    expect(s.playing).toBe(true)
    expect(s.loadId).toBe(1)
  })

  it('reproducir ya: la actual pasa al historial y la nueva suena', () => {
    const s = run(initialModel, { type: 'enqueue', tracks: [t(1), t(2)] }, { type: 'playNow', tracks: [t(9)] })
    expect(s.current?.title).toBe('Canción 9')
    expect(s.history.map((h) => h.title)).toEqual(['Canción 1'])
    expect(titles(s)).toEqual(['Canción 2'])
  })

  it('siguiente y anterior', () => {
    let s = run(initialModel, { type: 'enqueue', tracks: [t(1), t(2), t(3)] }, { type: 'next' })
    expect(s.current?.title).toBe('Canción 2')
    s = reducer(s, { type: 'prev' })
    expect(s.current?.title).toBe('Canción 1')
    expect(titles(s)).toEqual(['Canción 2', 'Canción 3'])
  })

  it('quitar y reordenar por uid', () => {
    let s = run(initialModel, { type: 'enqueue', tracks: [t(1), t(2), t(3), t(4)] })
    const [a, , c] = s.queue
    s = reducer(s, { type: 'reorder', uid: c.uid, toIndex: 0 })
    expect(titles(s)).toEqual(['Canción 4', 'Canción 2', 'Canción 3'])
    s = reducer(s, { type: 'remove', uid: a.uid })
    expect(titles(s)).toEqual(['Canción 4', 'Canción 3'])
  })

  it('al terminar la última se detiene (repetir apagado)', () => {
    const s = run(initialModel, { type: 'enqueue', tracks: [t(1)] }, { type: 'ended' })
    expect(s.current?.title).toBe('Canción 1')
    expect(s.playing).toBe(false)
  })

  it('repetir una vuelve a cargar la misma', () => {
    const s0 = run(initialModel, { type: 'enqueue', tracks: [t(1), t(2)] }, { type: 'setRepeat', mode: 'one' })
    const s1 = reducer(s0, { type: 'ended' })
    expect(s1.current?.uid).toBe(s0.current?.uid)
    expect(s1.loadId).toBe(s0.loadId + 1)
    // "siguiente" a mano sí avanza
    expect(reducer(s1, { type: 'next' }).current?.title).toBe('Canción 2')
  })

  it('repetir todo vuelve a empezar la cola', () => {
    const s = run(initialModel, { type: 'enqueue', tracks: [t(1), t(2)] }, { type: 'setRepeat', mode: 'all' }, { type: 'ended' }, { type: 'ended' })
    expect(s.current?.title).toBe('Canción 1')
    expect(titles(s)).toEqual(['Canción 2'])
    expect(s.playing).toBe(true)
  })

  it('aleatorio conserva las mismas canciones', () => {
    const tracks = Array.from({ length: 20 }, (_, i) => t(i))
    const s = run(initialModel, { type: 'enqueue', tracks }, { type: 'setShuffle', on: true })
    expect([...titles(s)].sort()).toEqual(tracks.slice(1).map((x) => x.title).sort())
  })

  it('ignora pistas inválidas que lleguen del cel', () => {
    const s = reducer(initialModel, { type: 'enqueue', tracks: [{ videoId: '<script>', title: 'x', artist: '' } as Track] })
    expect(s.current).toBeNull()
  })

  it('el volumen se limita a 0–100', () => {
    expect(reducer(initialModel, { type: 'setVolume', volume: 150 }).volume).toBe(100)
    expect(reducer(initialModel, { type: 'setVolume', volume: -3 }).volume).toBe(0)
  })
})
