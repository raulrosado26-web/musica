import { Pause, Play, Repeat, Repeat1, Shuffle, SkipBack, SkipForward } from 'lucide-react'
import type { Command, RepeatMode } from '../../lib/protocol'

type Props = {
  playing: boolean
  shuffle: boolean
  repeat: RepeatMode
  disabled?: boolean
  onCommand: (c: Command) => void
  size: 'lap' | 'phone'
}

export const nextRepeat = (r: RepeatMode): RepeatMode => (r === 'off' ? 'all' : r === 'all' ? 'one' : 'off')
const repeatLabel = (r: RepeatMode) => (r === 'off' ? 'Repetir: apagado' : r === 'all' ? 'Repetir: toda la cola' : 'Repetir: esta canción')

/** Aleatorio, anterior, play/pausa, siguiente y repetir. Mismo componente en lap y cel. */
export default function Controls({ playing, shuffle, repeat, disabled, onCommand, size }: Props) {
  const lap = size === 'lap'
  const toggleBase = lap ? 'size-12 rounded-xl border' : 'size-11 rounded-xl'
  const toggle = (on: boolean) =>
    `${toggleBase} grid place-items-center transition disabled:opacity-40 ${
      on ? 'border-chip-line bg-chip text-chip-ink' : lap ? 'border-line bg-card text-ink hover:border-muted' : 'text-muted'
    }`
  const skip = `grid ${lap ? 'size-14 rounded-[14px]' : 'size-14 rounded-2xl'} place-items-center border border-line bg-card text-ink transition hover:border-muted disabled:opacity-40`
  const RepeatIcon = repeat === 'one' ? Repeat1 : Repeat

  return (
    <div className={`flex items-center ${lap ? 'gap-3.5' : 'justify-between'}`}>
      <button type="button" aria-label="Aleatorio" aria-pressed={shuffle} title="Aleatorio" disabled={disabled} className={toggle(shuffle)} onClick={() => onCommand({ type: 'shuffle', on: !shuffle })}>
        <Shuffle size={20} aria-hidden />
      </button>
      <button type="button" aria-label="Anterior" title="Anterior" disabled={disabled} className={skip} onClick={() => onCommand({ type: 'prev' })}>
        <SkipBack size={22} fill="currentColor" aria-hidden />
      </button>
      <button
        type="button"
        aria-label={playing ? 'Pausar' : 'Reproducir'}
        title={playing ? 'Pausar' : 'Reproducir'}
        disabled={disabled}
        className={`grid place-items-center bg-play text-play-icon transition active:scale-95 disabled:opacity-40 ${lap ? 'size-[76px] rounded-[20px]' : 'size-20 rounded-3xl'}`}
        onClick={() => onCommand({ type: playing ? 'pause' : 'play' })}
      >
        {playing ? <Pause size={30} fill="currentColor" aria-hidden /> : <Play size={30} fill="currentColor" className="translate-x-0.5" aria-hidden />}
      </button>
      <button type="button" aria-label="Siguiente" title="Siguiente" disabled={disabled} className={skip} onClick={() => onCommand({ type: 'next' })}>
        <SkipForward size={22} fill="currentColor" aria-hidden />
      </button>
      <button
        type="button"
        aria-label={repeatLabel(repeat)}
        aria-pressed={repeat !== 'off'}
        title={repeatLabel(repeat)}
        disabled={disabled}
        className={toggle(repeat !== 'off')}
        onClick={() => onCommand({ type: 'repeat', mode: nextRepeat(repeat) })}
      >
        <RepeatIcon size={20} aria-hidden />
      </button>
    </div>
  )
}
