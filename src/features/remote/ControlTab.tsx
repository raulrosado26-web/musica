import { LogOut, Minus, Plus, Search, Settings, Sparkles } from 'lucide-react'
import { useRef, useState } from 'react'
import Cover from '../../components/Cover'
import Slider from '../../components/Slider'
import { Button, IconButton, Pill } from '../../components/ui'
import { DEMO_STARTER } from '../../lib/backend/demoTracks'
import { formatDuration } from '../../lib/format'
import type { Command, RemoteState } from '../../lib/protocol'
import Controls from '../player/Controls'
import { useInterpolatedPosition, useOptimistic } from './usePlayback'

type Props = {
  state: RemoteState | null
  receivedAt: number
  lapName: string
  online: boolean
  send: (c: Command) => void
  onDisconnect: () => void
  onSettings: () => void
  onSearch: () => void
}

export default function ControlTab({ state, receivedAt, lapName, online, send, onDisconnect, onSettings, onSearch }: Props) {
  const pos = useInterpolatedPosition(state, receivedAt)
  const [drag, setDrag] = useState<number | null>(null)
  const [playing, setPlaying] = useOptimistic(!!state?.playing)
  const [volume, setVolume] = useOptimistic(state?.volume ?? 70)
  const [shuffle, setShuffle] = useOptimistic(!!state?.shuffle)
  const [repeat, setRepeat] = useOptimistic(state?.repeat ?? 'off')
  const cur = state?.current ?? null
  const dur = state?.durationSec || cur?.durationSec || 0
  const shownPos = drag ?? pos

  const command = (c: Command) => {
    if (c.type === 'play') setPlaying(true)
    if (c.type === 'pause') setPlaying(false)
    if (c.type === 'shuffle') setShuffle(c.on)
    if (c.type === 'repeat') setRepeat(c.mode)
    send(c)
  }
  // Al arrastrar se manda como máximo un comando cada 120 ms; al soltar, siempre.
  const lastVol = useRef(0)
  const setVol = (v: number, force = true) => {
    const nv = Math.max(0, Math.min(100, Math.round(v)))
    setVolume(nv)
    if (!force && Date.now() - lastVol.current < 120) return
    lastVol.current = Date.now()
    send({ type: 'volume', volume: nv })
  }

  return (
    <div className="flex min-h-full flex-col gap-[18px] px-6 pt-6 pb-4">
      <div className="flex items-center justify-between gap-2">
        <Pill dot={online ? 'online' : 'wait'} className="!px-3 !py-1.5 !text-xs">
          Conectado a {lapName}
        </Pill>
        <span className="flex gap-2">
          <IconButton label="Apariencia" onClick={onSettings}>
            <Settings size={18} aria-hidden />
          </IconButton>
          <IconButton label="Desconectar" onClick={onDisconnect}>
            <LogOut size={18} aria-hidden />
          </IconButton>
        </span>
      </div>

      {state?.needsUnlock && cur && (
        <p role="alert" className="rounded-2xl border border-chip-line bg-chip px-4 py-3 text-sm text-chip-ink">
          El navegador de la lap no deja sonar audio todavía. Toca la pantalla de la lap una vez para activarlo.
        </p>
      )}

      <Cover videoId={cur?.videoId} className="size-[min(260px,62vw,28dvh)] self-center" rounded="rounded-[20px]" />

      {cur ? (
        <div className="flex flex-col items-center gap-1 text-center">
          <h1 className="font-display text-[26px] leading-tight font-bold break-words">{cur.title}</h1>
          <span className="text-[15px] text-muted">{[cur.artist, cur.album].filter(Boolean).join(' · ')}</span>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-3 text-center">
          <h1 className="font-display text-[26px] font-bold">Nada sonando todavía</h1>
          <p className="text-[15px] text-muted">Busca algo para empezar.</p>
          <div className="flex w-full flex-col gap-2">
            <Button onClick={onSearch}>
              <Search size={16} aria-hidden /> Buscar canciones
            </Button>
            <Button variant="outline" onClick={() => send({ type: 'enqueue', tracks: DEMO_STARTER })}>
              <Sparkles size={16} aria-hidden /> Probar con 3 canciones de ejemplo
            </Button>
          </div>
        </div>
      )}

      <div className="flex flex-col">
        <Slider
          label="Avance de la canción"
          value={shownPos}
          max={Math.max(1, dur)}
          disabled={!cur}
          valueText={`${formatDuration(shownPos)} de ${formatDuration(dur)}`}
          onInput={setDrag}
          onCommit={(v) => {
            setDrag(null)
            send({ type: 'seek', positionSec: v })
          }}
        />
        <div className="-mt-2.5 flex justify-between text-xs text-muted tabular-nums">
          <span>{formatDuration(shownPos)}</span>
          <span>{formatDuration(dur)}</span>
        </div>
      </div>

      <Controls size="phone" playing={playing} shuffle={shuffle} repeat={repeat} disabled={!cur && !state?.queue.length} onCommand={command} />

      <div className="flex items-center gap-1 rounded-[14px] border border-line bg-card px-2 py-1">
        <button type="button" aria-label="Bajar volumen" className="grid size-11 shrink-0 place-items-center rounded-xl text-ink" onClick={() => setVol(volume - 5)}>
          <Minus size={20} aria-hidden />
        </button>
        <Slider label="Volumen" value={volume} max={100} fill="var(--ink)" valueText={`${volume}%`} onInput={(v) => setVol(v, false)} onCommit={(v) => setVol(v)} />
        <span className="w-10 shrink-0 text-right text-[13px] text-muted tabular-nums">{volume}%</span>
        <button type="button" aria-label="Subir volumen" className="grid size-11 shrink-0 place-items-center rounded-xl text-ink" onClick={() => setVol(volume + 5)}>
          <Plus size={20} aria-hidden />
        </button>
      </div>
    </div>
  )
}
