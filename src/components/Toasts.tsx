import { CircleAlert, CircleCheck, Info } from 'lucide-react'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

type Tone = 'ok' | 'warn' | 'info'
type Toast = { id: number; text: string; tone: Tone }
type Ctx = { show: (text: string, tone?: Tone) => void; toasts: Toast[]; setInline: (on: boolean) => void }

const ToastCtx = createContext<Ctx>({ show: () => {}, toasts: [], setInline: () => {} })
let seq = 0
const ICON = { ok: CircleCheck, warn: CircleAlert, info: Info }

function ToastItem({ t }: { t: Toast }) {
  const I = ICON[t.tone]
  return (
    <div className="flex max-w-md items-center gap-2.5 rounded-2xl bg-strip px-4 py-3 text-sm font-medium text-white shadow-lg">
      <I size={18} aria-hidden className={`shrink-0 ${t.tone === 'warn' ? 'text-accent' : t.tone === 'ok' ? 'text-[#7fd1a3]' : 'text-strip-muted'}`} />
      {t.text}
    </div>
  )
}

/**
 * Avisos cortos, anunciados a lectores de pantalla. En el cel flotan arriba (no
 * tapan la barra de pestañas). La lap los muestra dentro de la página con
 * <InlineToasts/> para que nunca queden encima del reproductor de YouTube.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const [inline, setInline] = useState(false)
  const show = useCallback((text: string, tone: Tone = 'info') => {
    const id = ++seq
    setToasts((t) => [...t.filter((x) => x.text !== text), { id, text, tone }].slice(-2))
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), tone === 'warn' ? 6000 : 2200)
  }, [])
  const value = useMemo(() => ({ show, toasts, setInline }), [show, toasts])
  return (
    <ToastCtx.Provider value={value}>
      {children}
      {!inline && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed inset-x-0 top-[max(0.75rem,env(safe-area-inset-top))] z-50 flex flex-col items-center gap-2 px-4"
        >
          {toasts.map((t) => (
            <ToastItem key={t.id} t={t} />
          ))}
        </div>
      )}
    </ToastCtx.Provider>
  )
}

/** Avisos dentro del flujo de la página (no flotan sobre nada). */
export function InlineToasts() {
  const { toasts, setInline } = useContext(ToastCtx)
  useEffect(() => {
    setInline(true)
    return () => setInline(false)
  }, [setInline])
  return (
    <div role="status" aria-live="polite" className="flex flex-col gap-2 empty:hidden">
      {toasts.map((t) => (
        <ToastItem key={t.id} t={t} />
      ))}
    </div>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useToast() {
  return useContext(ToastCtx)
}
