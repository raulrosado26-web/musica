import { ExternalLink, RefreshCw, Settings } from 'lucide-react'
import { env } from '../../lib/env'
import { formatDuration } from '../../lib/format'
import { Button, IconButton, Pill, Spinner } from '../../components/ui'
import QrCode from '../session/QrCode'

type Props = {
  code: string | null
  remaining: number // segundos
  status: 'creating' | 'ready' | 'error'
  error: string | null
  demo: boolean
  onNewCode: () => void
  onOpenSettings: () => void
  linkLabel: string
}

const STEPS = [
  ['Abre la cámara del cel', 'Apunta al QR. No hay que instalar ninguna app.'],
  ['Se abre el control remoto', 'Busca canciones, arma la cola, pausa y sube el volumen.'],
  ['La música suena en esta lap', 'Aquí ves la carátula, el avance y lo que sigue.'],
]

export function remoteUrl(code: string) {
  return `${env.publicUrl}/r/${code}`
}

export function ShortLink({ code, size = 'lg' }: { code: string; size?: 'lg' | 'sm' }) {
  const host = env.publicUrl.replace(/^https?:\/\//, '')
  return (
    <span className={`font-display font-semibold break-all ${size === 'lg' ? 'text-[22px]' : 'text-base'}`}>
      {host}/r/
      <span className="rounded-md bg-accent px-2 text-on-accent tracking-wider">{code}</span>
    </span>
  )
}

export default function PairingScreen({ code, remaining, status, error, demo, onNewCode, onOpenSettings, linkLabel }: Props) {
  const expired = status === 'ready' && remaining <= 0
  return (
    <main className="mx-auto flex min-h-dvh max-w-[1280px] flex-col gap-7 px-5 py-8 sm:px-10 lg:px-16 lg:py-12">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <span className="text-[13px] text-muted">Música · Vincular</span>
          <h1 className="font-display text-3xl font-bold tracking-tight sm:text-[40px]">Escanea para controlar tu música</h1>
        </div>
        <div className="flex items-center gap-2">
          <Pill dot={linkLabel === 'Reconectando…' ? 'wait' : undefined}>{linkLabel}</Pill>
          <IconButton label="Apariencia" onClick={onOpenSettings}>
            <Settings size={18} aria-hidden />
          </IconButton>
        </div>
      </header>

      <div className="flex grow flex-col gap-7 lg:flex-row">
        <section
          aria-label="Código para vincular"
          className="flex flex-col items-center justify-center gap-5 rounded-[20px] border border-line bg-card p-6 sm:p-8 lg:w-[440px] lg:shrink-0"
        >
          {status === 'creating' && (
            <div className="grid size-[286px] place-items-center text-muted">
              <Spinner size={32} />
              <span className="sr-only">Generando código…</span>
            </div>
          )}
          {status === 'error' && (
            <div className="flex size-[286px] flex-col items-center justify-center gap-4 text-center">
              <p className="text-muted">{error}</p>
              <Button onClick={onNewCode}>
                <RefreshCw size={16} aria-hidden /> Reintentar
              </Button>
            </div>
          )}
          {status === 'ready' && code && (
            <>
              <div className="relative">
                <QrCode url={remoteUrl(code)} size={250} dimmed={expired} />
                {expired && (
                  <span className="absolute inset-0 grid place-items-center font-display text-xl font-bold text-[#17191E]">Código expirado</span>
                )}
              </div>
              <div className="flex flex-col items-center gap-1 text-center">
                <span className="text-[13px] text-muted">O entra desde el cel a</span>
                <ShortLink code={code} />
              </div>
              {demo && !expired && (
                <a
                  href={`/r/${code}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-line px-4 text-sm font-semibold hover:border-muted"
                >
                  <ExternalLink size={16} aria-hidden /> Abrir el control en otra pestaña
                </a>
              )}
            </>
          )}
        </section>

        <div className="flex grow flex-col gap-4">
          <section className="flex flex-col gap-[22px] rounded-[20px] border border-line bg-card px-6 py-7 sm:px-8">
            <h2 className="font-display text-xl font-semibold">Así se conecta</h2>
            <ol className="flex flex-col gap-[22px]">
              {STEPS.map(([title, text], i) => (
                <li key={title} className="flex items-start gap-4">
                  <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-play font-display font-bold text-play-icon">
                    {i + 1}
                  </span>
                  <span className="flex flex-col gap-0.5">
                    <span className="font-semibold">{title}</span>
                    <span className="text-sm text-muted">{text}</span>
                  </span>
                </li>
              ))}
            </ol>
          </section>

          {demo && (
            <p className="rounded-[20px] border border-chip-line bg-chip px-6 py-4 text-sm text-chip-ink">
              <strong>Modo demo:</strong> no hay claves de Supabase en <code>.env.local</code>. El control funciona solo en otra pestaña de este mismo navegador.
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-4 rounded-[20px] bg-strip px-6 py-5 sm:px-7">
            <div className="flex flex-col gap-0.5">
              <span className="text-sm font-semibold text-white">
                {status !== 'ready' ? 'Preparando el código…' : expired ? 'El código expiró' : `El código expira en ${formatDuration(remaining)}`}
              </span>
              <span className="text-[13px] text-strip-muted">
                {expired ? 'Genera uno nuevo para vincular el cel.' : 'Solo un cel puede controlar la sesión a la vez.'}
              </span>
            </div>
            <Button onClick={onNewCode} disabled={status === 'creating'}>
              Nuevo código
            </Button>
          </div>
        </div>
      </div>
    </main>
  )
}
