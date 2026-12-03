import { Volume1, Volume2, VolumeX } from 'lucide-react'
import { useState } from 'react'
import Slider from '../../components/Slider'
import { formatDuration } from '../../lib/format'
import type { Command } from '../../lib/protocol'
import Controls from '../player/Controls'
import type { PlayerEngine } from '../player/usePlayerEngine'
import { PlayerSlot } from './FloatingPlayer'

/** Tarjeta principal de la lap: reproductor (carátula), datos, avance, controles y volumen. */
export default function NowPlaying({ engine, onCommand }: { engine: PlayerEngine; onCommand: (c: Command) => void }) {
  const { model, position, duration, isPlaying } = engine
  const [drag, setDrag] = useState<number | null>(null)
  const cur = model.current
  const pos = drag ?? Math.min(position, duration || position)
  const VolIcon = model.volume === 0 ? VolumeX : model.volume < 50 ? Volume1 : Volume2

  return (
    <section
      aria-label="Ahora suena"
      className="flex w-full min-w-0 flex-col items-center gap-7 rounded-[20px] lg:w-auto lg:grow border border-line bg-card p-5 sm:p-8 md:flex-row md:gap-9"
    >
      {/* El reproductor oficial de YouTube se coloca aquí, visible y sin nada encima. */}
      <PlayerSlot className="aspect-square w-full max-w-[380px] min-w-[200px] shrink-0 md:w-[min(380px,40vw)]" />

      <div className="flex w-full min-w-0 grow flex-col gap-[22px]">
        <div className="flex min-w-0 flex-col gap-1.5">
          {cur?.album && <span className="text-[13px] font-semibold uppercase tracking-wider text-accent-ink">Del álbum {cur.album}</span>}
          <h2 className="font-display text-3xl leading-[1.1] font-bold break-words lg:text-[40px]">{cur ? cur.title : 'Nada sonando'}</h2>
          <span className="text-lg text-muted">{cur ? cur.artist : 'Busca canciones desde el cel para empezar.'}</span>
        </div>

        <div className="flex flex-col">
          <Slider
            label="Avance de la canción"
            value={pos}
            max={Math.max(1, duration)}
            height={8}
            disabled={!cur}
            valueText={`${formatDuration(pos)} de ${formatDuration(duration)}`}
            onInput={setDrag}
            onCommit={(v) => {
              setDrag(null)
              onCommand({ type: 'seek', positionSec: v })
            }}
          />
          <div className="-mt-2 flex justify-between text-[13px] text-muted tabular-nums">
            <span>{formatDuration(pos)}</span>
            <span>{formatDuration(duration)}</span>
          </div>
        </div>

        <Controls size="lap" playing={isPlaying} shuffle={model.shuffle} repeat={model.repeat} disabled={!cur && !model.queue.length} onCommand={onCommand} />

        <div className="flex items-center gap-3 text-[13px] text-muted">
          <VolIcon size={18} aria-hidden />
          <Slider
            className="!w-[200px]"
            label="Volumen"
            value={model.volume}
            max={100}
            fill="var(--ink)"
            valueText={`${model.volume}%`}
            onInput={(v) => onCommand({ type: 'volume', volume: v })}
            onCommit={(v) => onCommand({ type: 'volume', volume: v })}
          />
          <span className="w-10 tabular-nums">{model.volume}%</span>
        </div>
      </div>
    </section>
  )
}
