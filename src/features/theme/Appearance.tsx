import { Minus, Plus } from 'lucide-react'
import type { ReactNode } from 'react'
import type { ThemeMode, ThemePref } from '../../lib/protocol'
import { formatClock, minutesNow } from '../../lib/format'
import { useNow } from '../../lib/useNow'
import { resolveTheme, stepMinutes } from './theme'

type Props = {
  pref: ThemePref
  onChange: (p: ThemePref) => void
  /** Contenido extra al final de la columna izquierda (la lap muestra ahí el reproductor). */
  aside?: ReactNode
  /** Botón para regresar, a la izquierda del título. */
  backButton?: ReactNode
}

const OPTIONS: { id: ThemeMode; name: string; desc: (p: ThemePref) => string }[] = [
  { id: 'dark', name: 'Oscuro', desc: () => 'Siempre oscuro. Ideal de noche.' },
  { id: 'light', name: 'Claro', desc: () => 'Siempre claro. Ideal de día.' },
  {
    id: 'auto',
    name: 'Automático por horario',
    desc: (p) => `Claro de ${formatClock(p.from)} a ${formatClock(p.to)}, oscuro el resto.`,
  },
]

/** Miniatura fija de cada tema (no cambia con el tema activo). */
function Thumb({ mode }: { mode: ThemeMode }) {
  const bg = mode === 'dark' ? '#17191E' : mode === 'light' ? '#F6F4EF' : 'linear-gradient(90deg,#F6F4EF 50%,#17191E 50%)'
  const tile = mode === 'dark' ? '#3A3D46' : mode === 'light' ? '#E6E2D9' : '#8E8A82'
  return (
    <span
      aria-hidden
      className="flex h-[60px] w-24 shrink-0 flex-col gap-2 rounded-[10px] border border-line p-2.5"
      style={{ background: bg }}
    >
      <span className="h-1.5 w-9 rounded-full bg-[#F5B544]" />
      <span className="flex gap-1.5">
        {[0, 1, 2].map((i) => (
          <span key={i} className="h-[18px] w-5 rounded" style={{ background: tile }} />
        ))}
      </span>
    </span>
  )
}

function Stepper({ label, value, onDown, onUp, disabled }: { label: string; value: number; onDown: () => void; onUp: () => void; disabled: boolean }) {
  const btn =
    'grid size-11 shrink-0 place-items-center rounded-xl border border-line bg-card text-ink transition hover:border-ink disabled:cursor-not-allowed'
  return (
    <div className="flex flex-col gap-2.5 rounded-[14px] border border-line bg-bg px-4 py-3.5">
      <span className="text-[13px] text-muted">{label}</span>
      <div className="flex items-center justify-between gap-1.5">
        <button type="button" className={btn} onClick={onDown} disabled={disabled} aria-label={`${label}: media hora antes`}>
          <Minus size={18} aria-hidden />
        </button>
        <span className="font-display text-2xl font-bold whitespace-nowrap tabular-nums xl:text-[28px]" aria-live="polite">
          {formatClock(value)}
        </span>
        <button type="button" className={btn} onClick={onUp} disabled={disabled} aria-label={`${label}: media hora después`}>
          <Plus size={18} aria-hidden />
        </button>
      </div>
    </div>
  )
}

function DayBar({ from, to, now }: { from: number; to: number; now: number }) {
  const pct = (m: number) => `${((m / 1440) * 100).toFixed(3)}%`
  const segs: [number, number][] = from < to ? [[from, to]] : [[from, 1440], [0, to]]
  return (
    <div className="flex flex-col gap-2">
      <div
        role="img"
        aria-label={`Línea de 24 horas: modo claro de ${formatClock(from)} a ${formatClock(to)}, ahora son las ${formatClock(now)}`}
        className="relative h-3.5 overflow-hidden rounded-full bg-[#2B2E35]"
      >
        {segs.map(([a, b]) => (
          <div key={a} className="absolute inset-y-0 bg-accent" style={{ left: pct(a), width: pct(b - a) }} />
        ))}
        <div
          className="absolute inset-y-0 w-[3px] -translate-x-1/2 bg-ink shadow-[0_0_0_2px_var(--card)]"
          style={{ left: pct(now) }}
        />
      </div>
      <div className="flex justify-between text-xs text-muted" aria-hidden>
        <span>12 am</span>
        <span>6 am</span>
        <span>12 pm</span>
        <span>6 pm</span>
        <span>12 am</span>
      </div>
    </div>
  )
}

export default function Appearance({ pref, onChange, aside, backButton }: Props) {
  const date = useNow()
  const now = minutesNow(date)
  const active = resolveTheme(pref, now)
  const auto = pref.mode === 'auto'

  const summary = auto
    ? `Claro de ${formatClock(pref.from)} a ${formatClock(pref.to)}. Fuera de ese horario la página se pone oscura sola, sin tocar nada.`
    : pref.mode === 'dark'
      ? 'Elegiste siempre oscuro: el horario no se usa.'
      : 'Elegiste siempre claro: el horario no se usa.'

  return (
    <div className="flex flex-col gap-6 lg:gap-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          {backButton}
          <div className="flex flex-col gap-1.5">
            <span className="text-[13px] text-muted">Música · Ajustes</span>
            <h1 className="font-display text-3xl font-bold tracking-tight lg:text-[40px]">Apariencia</h1>
          </div>
        </div>
        <span className="rounded-full border border-chip-line bg-chip px-3.5 py-2 text-[13px] font-semibold text-chip-ink">
          Ahora {formatClock(now)} · modo {active === 'dark' ? 'oscuro' : 'claro'} activo
        </span>
      </div>

      <div className="flex flex-col gap-7 lg:flex-row">
        <div className="flex flex-col gap-3.5 lg:w-[520px] lg:shrink-0">
          <fieldset className="flex flex-col gap-3.5">
            <legend className="mb-3.5 text-xs font-semibold uppercase tracking-wider text-muted">Tema</legend>
            {OPTIONS.map((o) => {
              const sel = pref.mode === o.id
              return (
                <label
                  key={o.id}
                  className={`flex w-full cursor-pointer items-center gap-4 rounded-2xl bg-card px-4 py-3.5 transition has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent sm:gap-[18px] ${
                    sel ? 'border-2 border-ink' : 'border border-line hover:border-muted'
                  }`}
                >
                  <input
                    type="radio"
                    name="theme-mode"
                    value={o.id}
                    checked={sel}
                    onChange={() => onChange({ ...pref, mode: o.id })}
                    className="sr-only"
                  />
                  <Thumb mode={o.id} />
                  <span className="flex min-w-0 grow flex-col gap-1 text-left">
                    <span className="font-display text-lg font-semibold">{o.name}</span>
                    <span className="text-sm text-muted">{o.desc(pref)}</span>
                  </span>
                  <span
                    aria-hidden
                    className={`grid size-[22px] shrink-0 place-items-center rounded-full border-2 ${sel ? 'border-ink' : 'border-[#8E8A82]'}`}
                  >
                    <span className={`size-3 rounded-full ${sel ? 'bg-accent' : ''}`} />
                  </span>
                </label>
              )
            })}
          </fieldset>
          {aside}
        </div>

        <section
          aria-labelledby="schedule-title"
          className="flex grow flex-col gap-[22px] rounded-[20px] border border-line bg-card px-5 py-6 sm:px-8 sm:py-7"
        >
          <h2 id="schedule-title" className="font-display text-xl font-semibold">
            Horario del modo claro
          </h2>
          <div className={`flex flex-col gap-[22px] transition-opacity ${auto ? '' : 'opacity-45'}`}>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Stepper
                label="Desde"
                value={pref.from}
                disabled={!auto}
                onDown={() => onChange(stepMinutes(pref, 'from', -30))}
                onUp={() => onChange(stepMinutes(pref, 'from', 30))}
              />
              <Stepper
                label="Hasta"
                value={pref.to}
                disabled={!auto}
                onDown={() => onChange(stepMinutes(pref, 'to', -30))}
                onUp={() => onChange(stepMinutes(pref, 'to', 30))}
              />
            </div>
            <DayBar from={pref.from} to={pref.to} now={now} />
          </div>
          <p className="text-sm leading-relaxed">{summary}</p>
          <p className="border-t border-line pt-4 text-[13px] text-muted">
            Aplica a la página de la lap y al control del cel. El cambio es automático, aunque esté sonando música.
          </p>
        </section>
      </div>
    </div>
  )
}
