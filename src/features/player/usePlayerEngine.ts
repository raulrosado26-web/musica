import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import type { Command, NoticeKind } from '../../lib/protocol'
import { readJson, writeJson } from '../../lib/storage'
import { type PlayerModel, initialModel, reducer } from './model'
import { loadYouTubeApi, playerErrorText } from './youtube'

const STORE_KEY = 'musica.lap.player'
const PS = { UNSTARTED: -1, ENDED: 0, PLAYING: 1, PAUSED: 2, BUFFERING: 3, CUED: 5 }

type Stored = Pick<PlayerModel, 'current' | 'queue' | 'history' | 'shuffle' | 'repeat' | 'volume'> & { position: number }

function loadStored(): PlayerModel {
  const s = readJson<Stored>(localStorage, STORE_KEY)
  if (!s || !Array.isArray(s.queue)) return initialModel
  return {
    ...initialModel,
    current: s.current ?? null,
    queue: s.queue,
    history: Array.isArray(s.history) ? s.history.slice(-20) : [],
    shuffle: !!s.shuffle,
    repeat: s.repeat === 'all' || s.repeat === 'one' ? s.repeat : 'off',
    volume: typeof s.volume === 'number' ? s.volume : 70,
    playing: false, // después de recargar, la lap queda en pausa
    loadId: s.current ? 1 : 0,
    startAt: Math.max(0, Math.floor(s.position || 0)),
  }
}

function hasUserActivation(): boolean {
  const ua = (navigator as unknown as { userActivation?: { hasBeenActive: boolean } }).userActivation
  return !!ua?.hasBeenActive
}

export type PlayerEngine = ReturnType<typeof usePlayerEngine>

/**
 * Une el modelo (cola, play/pausa, volumen) con el IFrame Player de YouTube.
 * `hostRef` va en el div donde se monta el reproductor.
 */
export function usePlayerEngine(onNotice: (kind: NoticeKind, text: string) => void) {
  const [model, dispatch] = useReducer(reducer, undefined, loadStored)
  const [ready, setReady] = useState(false)
  const [apiError, setApiError] = useState(false)
  const [playerState, setPlayerState] = useState(PS.UNSTARTED)
  const [position, setPosition] = useState(model.startAt)
  const [duration, setDuration] = useState(model.current?.durationSec ?? 0)
  const [unlocked, setUnlocked] = useState(hasUserActivation)

  const player = useRef<YT.Player | null>(null)
  const modelRef = useRef(model)
  const noticeRef = useRef(onNotice)
  const lastLoad = useRef(0)
  const errors = useRef(0)
  const blockTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const unlockedRef = useRef(unlocked)
  useEffect(() => {
    modelRef.current = model
    noticeRef.current = onNotice
    unlockedRef.current = unlocked
  })

  // ── Montaje del reproductor ─────────────────────────────────────────
  const hostRef = useCallback((el: HTMLDivElement | null) => {
    if (!el || player.current) return
    const mount = document.createElement('div')
    el.appendChild(mount)
    loadYouTubeApi()
      .then((YTApi) => {
        player.current = new YTApi.Player(mount, {
          width: '100%',
          height: '100%',
          playerVars: {
            autoplay: 0,
            controls: 0,
            disablekb: 1,
            fs: 0,
            iv_load_policy: 3,
            playsinline: 1,
            rel: 0,
            origin: window.location.origin,
          },
          events: {
            onReady: () => setReady(true),
            onStateChange: (e) => onStateChange(e.data),
            onError: (e) => onError(Number(e.data)),
          },
        })
      })
      .catch(() => setApiError(true))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function onStateChange(state: number) {
    setPlayerState(state)
    const m = modelRef.current
    if (state === PS.PLAYING) {
      errors.current = 0
      clearTimeout(blockTimer.current)
      if (!unlockedRef.current) setUnlocked(true) // el navegador sí dejó sonar
      if (!m.playing) dispatch({ type: 'setPlaying', playing: true })
    } else if (state === PS.PAUSED) {
      if (m.playing && unlockedRef.current) dispatch({ type: 'setPlaying', playing: false })
    } else if (state === PS.ENDED) {
      dispatch({ type: 'ended' })
    }
  }

  function onError(code: number) {
    const m = modelRef.current
    // Si el error es de un video del que ya nos movimos, no hay nada que saltar.
    const failedId = (player.current as unknown as { getVideoData?: () => { video_id?: string } })?.getVideoData?.()?.video_id
    if (failedId && m.current && failedId !== m.current.videoId) return
    const title = m.current?.title ?? 'La canción'
    errors.current++
    clearTimeout(blockTimer.current)
    const hasNext = m.queue.length > 0 || m.repeat === 'all'
    noticeRef.current('unavailable', `«${title}» no está disponible: ${playerErrorText(code)}.${hasNext ? ' Pasamos a la siguiente.' : ''}`)
    if (errors.current >= 5) {
      dispatch({ type: 'setPlaying', playing: false })
      return
    }
    if (hasNext) dispatch({ type: 'next' })
    else dispatch({ type: 'setPlaying', playing: false })
  }

  // Si el navegador bloquea el audio, avisa y espera a que toquen la lap.
  const armBlockCheck = useCallback(() => {
    clearTimeout(blockTimer.current)
    blockTimer.current = setTimeout(() => {
      const st = player.current?.getPlayerState?.()
      if (st !== PS.PLAYING && st !== PS.BUFFERING && modelRef.current.playing && !unlockedRef.current) {
        noticeRef.current('autoplay', 'El navegador de la lap bloqueó el sonido. Toca la pantalla de la lap una vez para activarlo.')
      }
    }, 3000)
  }, [])

  // ── Efectos del modelo sobre el reproductor ─────────────────────────
  useEffect(() => {
    const p = player.current
    if (!ready || !p || model.loadId === lastLoad.current) return
    lastLoad.current = model.loadId
    if (!model.current) {
      p.stopVideo()
      setPosition(0)
      return
    }
    const args = { videoId: model.current.videoId, startSeconds: model.startAt }
    setPosition(model.startAt)
    setDuration(model.current.durationSec ?? 0)
    if (model.playing) {
      p.loadVideoById(args)
      armBlockCheck()
    } else p.cueVideoById(args)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, model.loadId])

  useEffect(() => {
    const p = player.current
    if (!ready || !p || !model.current) return
    const st = p.getPlayerState()
    if (model.playing && st !== PS.PLAYING && st !== PS.BUFFERING) {
      p.playVideo()
      armBlockCheck()
    } else if (!model.playing && (st === PS.PLAYING || st === PS.BUFFERING)) p.pauseVideo()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, model.playing])

  useEffect(() => {
    const p = player.current
    if (!ready || !p) return
    p.setVolume(model.volume)
    if (model.volume > 0) p.unMute()
  }, [ready, model.volume])

  // Avance y duración, para la interfaz y para el cel.
  useEffect(() => {
    if (!ready) return
    const iv = setInterval(() => {
      const p = player.current
      if (!p?.getCurrentTime) return
      const t = p.getCurrentTime() || 0
      const d = p.getDuration() || 0
      setPosition((old) => (Math.abs(old - t) > 0.2 ? t : old))
      if (d > 0) setDuration((old) => (Math.abs(old - d) > 0.5 ? d : old))
    }, 500)
    return () => clearInterval(iv)
  }, [ready])

  // Cualquier toque o tecla en la lap habilita el audio.
  useEffect(() => {
    if (unlocked) return
    const onGesture = () => {
      setUnlocked(true)
      if (modelRef.current.playing && modelRef.current.current) player.current?.playVideo?.()
    }
    window.addEventListener('pointerdown', onGesture, { once: true })
    window.addEventListener('keydown', onGesture, { once: true })
    return () => {
      window.removeEventListener('pointerdown', onGesture)
      window.removeEventListener('keydown', onGesture)
    }
  }, [unlocked])

  // Guardar la cola para que sobreviva a una recarga.
  const posRef = useRef(position)
  useEffect(() => {
    posRef.current = position
  }, [position])
  useEffect(() => {
    const save = () =>
      writeJson(localStorage, STORE_KEY, {
        current: model.current,
        queue: model.queue,
        history: model.history.slice(-20),
        shuffle: model.shuffle,
        repeat: model.repeat,
        volume: model.volume,
        position: posRef.current,
      } satisfies Stored)
    save()
    const iv = setInterval(save, 5000)
    window.addEventListener('pagehide', save)
    return () => {
      clearInterval(iv)
      window.removeEventListener('pagehide', save)
    }
  }, [model.current, model.queue, model.history, model.shuffle, model.repeat, model.volume])

  // ── Comandos (del cel o de los botones de la lap) ───────────────────
  const command = useCallback(
    (c: Command) => {
      const p = player.current
      switch (c.type) {
        case 'play':
          dispatch({ type: 'setPlaying', playing: true })
          break
        case 'pause':
          dispatch({ type: 'setPlaying', playing: false })
          break
        case 'next':
          dispatch({ type: 'next' })
          break
        case 'prev':
          if (posRef.current > 3 && p && modelRef.current.current) {
            p.seekTo(0, true)
            setPosition(0)
          } else dispatch({ type: 'prev' })
          break
        case 'seek': {
          const sec = Math.max(0, Number(c.positionSec) || 0)
          p?.seekTo(sec, true)
          setPosition(sec)
          break
        }
        case 'volume':
          dispatch({ type: 'setVolume', volume: Number(c.volume) || 0 })
          break
        case 'enqueue':
          if (Array.isArray(c.tracks)) dispatch({ type: 'enqueue', tracks: c.tracks.slice(0, 200) })
          break
        case 'playNow':
          if (Array.isArray(c.tracks)) dispatch({ type: 'playNow', tracks: c.tracks.slice(0, 200) })
          break
        case 'removeFromQueue':
          dispatch({ type: 'remove', uid: String(c.uid) })
          break
        case 'reorder':
          dispatch({ type: 'reorder', uid: String(c.uid), toIndex: Number(c.toIndex) })
          break
        case 'shuffle':
          dispatch({ type: 'setShuffle', on: !!c.on })
          break
        case 'repeat':
          if (c.mode === 'off' || c.mode === 'all' || c.mode === 'one') dispatch({ type: 'setRepeat', mode: c.mode })
          break
        case 'theme':
          break // lo maneja la lap con su ThemeProvider
      }
    },
    [],
  )

  const unlock = useCallback(() => {
    setUnlocked(true)
    if (modelRef.current.current) {
      dispatch({ type: 'setPlaying', playing: true })
      player.current?.playVideo?.()
    }
  }, [])

  const isPlaying = playerState === PS.PLAYING || playerState === PS.BUFFERING

  return {
    model,
    ready,
    apiError,
    position,
    duration: duration || model.current?.durationSec || 0,
    isPlaying,
    needsUnlock: !unlocked,
    hostRef,
    command,
    unlock,
  }
}
