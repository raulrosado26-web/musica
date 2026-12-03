import { useEffect, useRef, type CSSProperties } from 'react'

type Props = {
  label: string
  value: number
  max: number
  min?: number
  step?: number
  /** Mientras se arrastra. */
  onInput?: (v: number) => void
  /** Al soltar (o con teclado). */
  onCommit: (v: number) => void
  valueText?: string
  disabled?: boolean
  height?: number
  fill?: string
  className?: string
}

/** input type=range con estilos propios: accesible con teclado y lector de pantalla. */
export default function Slider({ label, value, max, min = 0, step = 1, onInput, onCommit, valueText, disabled, height = 6, fill, className }: Props) {
  const ref = useRef<HTMLInputElement>(null)
  const commitRef = useRef(onCommit)
  useEffect(() => {
    commitRef.current = onCommit
  }, [onCommit])

  // El evento nativo "change" se dispara al soltar; el onChange de React es "input".
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const h = () => commitRef.current(Number(el.value))
    el.addEventListener('change', h)
    return () => el.removeEventListener('change', h)
  }, [])

  const span = max - min || 1
  const pct = `${Math.max(0, Math.min(100, ((value - min) / span) * 100))}%`
  const style = { '--pct': pct, '--h': `${height}px`, ...(fill ? { '--fill': fill } : {}) } as CSSProperties

  return (
    <input
      ref={ref}
      type="range"
      className={`range ${className ?? ''}`}
      style={style}
      aria-label={label}
      aria-valuetext={valueText}
      min={min}
      max={max}
      step={step}
      value={value}
      disabled={disabled}
      onChange={(e) => onInput?.(Number(e.target.value))}
    />
  )
}
