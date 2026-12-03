import { LoaderCircle } from 'lucide-react'
import type { ButtonHTMLAttributes, ReactNode } from 'react'

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { label: string; children: ReactNode }

/** Botón solo con ícono: siempre lleva aria-label y mide al menos 44 px. */
export function IconButton({ label, children, className = '', ...rest }: BtnProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`grid size-11 shrink-0 place-items-center rounded-xl border border-line bg-card text-ink transition hover:border-muted disabled:opacity-50 ${className}`}
      {...rest}
    >
      {children}
    </button>
  )
}

export function Button({
  children,
  variant = 'accent',
  className = '',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'accent' | 'outline' | 'dark' }) {
  const styles = {
    accent: 'bg-accent text-on-accent hover:brightness-95',
    outline: 'border border-line bg-card text-ink hover:border-muted',
    dark: 'bg-play text-play-icon',
  }[variant]
  return (
    <button
      type="button"
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-[18px] py-3 text-sm font-semibold transition disabled:opacity-60 ${styles} ${className}`}
      {...rest}
    >
      {children}
    </button>
  )
}

export function Spinner({ size = 20, className = '' }: { size?: number; className?: string }) {
  return <LoaderCircle size={size} aria-hidden className={`animate-spin ${className}`} />
}

export function Pill({ children, dot, className = '' }: { children: ReactNode; dot?: 'online' | 'offline' | 'wait'; className?: string }) {
  const dotColor = dot === 'online' ? 'bg-online' : dot === 'wait' ? 'bg-accent animate-pulse' : 'bg-muted'
  return (
    <span
      className={`inline-flex min-w-0 items-center gap-2 rounded-full border border-chip-line bg-chip px-3.5 py-2 text-[13px] font-semibold text-chip-ink ${className}`}
    >
      {dot && <span aria-hidden className={`size-2 shrink-0 rounded-full ${dotColor}`} />}
      <span className="truncate">{children}</span>
    </span>
  )
}

/** Pantalla centrada para estados (conectando, error, desconectado…). */
export function StatusScreen({ icon, title, children, actions }: { icon: ReactNode; title: string; children?: ReactNode; actions?: ReactNode }) {
  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <div className="flex w-full max-w-sm flex-col items-center gap-4 text-center">
        <span className="grid size-16 place-items-center rounded-2xl bg-play text-play-icon">{icon}</span>
        <h1 className="font-display text-2xl font-bold">{title}</h1>
        {children && <div className="text-muted">{children}</div>}
        {actions && <div className="mt-2 flex w-full flex-col gap-2.5">{actions}</div>}
      </div>
    </main>
  )
}
