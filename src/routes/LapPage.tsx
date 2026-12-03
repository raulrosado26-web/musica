import { ArrowLeft, RotateCw, Settings, Unplug, Volume2 } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { InlineToasts, useToast } from '../components/Toasts'
import { Button, IconButton, Pill } from '../components/ui'
import Cover from '../components/Cover'
import { backend } from '../lib/backend'
import type { Command, NoticeKind } from '../lib/protocol'
import { useNow } from '../lib/useNow'
import { FloatingPlayerProvider, PlayerSlot } from '../features/lap/FloatingPlayer'
import NowPlaying from '../features/lap/NowPlaying'
import PairingScreen from '../features/lap/PairingScreen'
import { LinkCard, QueueCard } from '../features/lap/SideCards'
import { usePlayerEngine } from '../features/player/usePlayerEngine'
import { useLapHost } from '../features/session/useLapHost'
import Appearance from '../features/theme/Appearance'
import { useTheme } from '../features/theme/ThemeProvider'

/** Pantalla de la lap: Vincular → Reproduciendo, y Apariencia. */
export default function LapPage() {
  const { show } = useToast()
  const { pref, setPref } = useTheme()
  const noticeRef = useRef<(k: NoticeKind, t: string) => void>(() => {})
  const onNotice = useCallback(
    (kind: NoticeKind, text: string) => {
      show(text, kind === 'info' ? 'info' : 'warn')
      noticeRef.current(kind, text)
    },
    [show],
  )
  const engine = usePlayerEngine(onNotice)
  const host = useLapHost(engine, pref, setPref, show)
  useEffect(() => {
    noticeRef.current = host.notice
  }, [host.notice])

  const [view, setView] = useState<'main' | 'settings'>('main')
  const now = useNow(1000)
  const s = host.session
  const remaining = s ? Math.min(300, Math.max(0, Math.ceil((s.expiresAt - now.getTime()) / 1000))) : 0
  const codeExpired = !!s && !s.everPaired && remaining <= 0

  const onCommand = useCallback((c: Command) => engine.command(c), [engine])
  const reconnecting = host.linkStatus !== 'connected' && !!s

  const showPlaying = !!host.controller || !!s?.everPaired || !!engine.model.current
  const cur = engine.model.current

  let content
  if (view === 'settings') {
    content = (
      <main className="mx-auto flex min-h-dvh max-w-[1280px] flex-col gap-4 px-5 py-8 sm:px-10 lg:px-16 lg:py-12">
        <InlineToasts />
        <Appearance
          pref={pref}
          onChange={setPref}
          backButton={
            <IconButton label="Volver" onClick={() => setView('main')}>
              <ArrowLeft size={20} aria-hidden />
            </IconButton>
          }
          aside={
            cur && (
              <section aria-label="Sigue sonando" className="mt-3 flex flex-col gap-3 rounded-[20px] border border-line bg-card p-4">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted">Sigue sonando</span>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <PlayerSlot className="aspect-video w-full min-h-[200px] sm:w-[356px] sm:shrink-0" />
                  <span className="flex min-w-0 flex-col">
                    <span className="font-display text-lg font-semibold">{cur.title}</span>
                    <span className="text-sm text-muted">{cur.artist}</span>
                  </span>
                </div>
              </section>
            )
          }
        />
      </main>
    )
  } else if (!showPlaying) {
    content = (
      <PairingScreen
        code={s?.code ?? null}
        remaining={remaining}
        status={host.createStatus}
        error={host.createError}
        demo={backend.kind === 'local'}
        onNewCode={host.createSession}
        onOpenSettings={() => setView('settings')}
        linkLabel={reconnecting ? 'Reconectando…' : 'Esperando el cel…'}
      />
    )
  } else {
    const c = host.controller
    content = (
      <main className="mx-auto flex min-h-dvh max-w-[1280px] flex-col gap-6 px-5 py-8 sm:px-10 lg:px-16 lg:py-10">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-col gap-1">
            <span className="text-[13px] text-muted">Música · Reproduciendo en esta lap</span>
            <h1 className="font-display text-[28px] font-bold">Ahora suena</h1>
          </div>
          <div className="flex min-w-0 items-center gap-2">
            {reconnecting ? (
              <Pill dot="wait">Reconectando…</Pill>
            ) : c ? (
              <Pill dot={host.controllerOnline ? 'online' : 'wait'}>
                {host.controllerOnline ? `Controlado desde: ${c.name}` : `Reconectando con ${c.name}…`}
              </Pill>
            ) : (
              <Pill dot="offline">Sin cel conectado</Pill>
            )}
            {c && (
              <IconButton label={`Desconectar a ${c.name}`} onClick={host.kick}>
                <Unplug size={18} aria-hidden />
              </IconButton>
            )}
            <IconButton label="Apariencia" onClick={() => setView('settings')}>
              <Settings size={18} aria-hidden />
            </IconButton>
          </div>
        </header>

        {engine.apiError && (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-line bg-card px-6 py-4">
            <span>No se pudo cargar el reproductor de YouTube. Revisa tu conexión.</span>
            <Button variant="outline" onClick={() => window.location.reload()}>
              <RotateCw size={16} aria-hidden /> Recargar
            </Button>
          </div>
        )}

        {host.pending && (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-4 rounded-[20px] border border-chip-line bg-chip px-6 py-4 text-chip-ink">
            <span className="flex flex-col">
              <strong className="font-display text-lg">
                {c && c.name === host.pending.name ? `Otro ${host.pending.name}` : host.pending.name} quiere controlar la música
              </strong>
              <span className="text-sm">{c ? `Si lo dejas pasar, el ${c.name} que la controla ahora se desconecta.` : '¿Lo dejas pasar?'}</span>
            </span>
            <span className="flex gap-2">
              <Button variant="outline" onClick={host.deny}>
                No
              </Button>
              <Button onClick={() => host.pending && host.approve(host.pending)}>Dejar pasar</Button>
            </span>
          </div>
        )}

        {engine.needsUnlock && (
          <button
            type="button"
            onClick={engine.unlock}
            className="flex min-h-20 w-full items-center justify-center gap-3 rounded-[20px] bg-accent px-6 py-5 font-display text-2xl font-bold text-on-accent transition hover:brightness-95"
          >
            <Volume2 size={28} aria-hidden /> Toca para activar el sonido
          </button>
        )}

        <div className="flex grow flex-col gap-7 lg:flex-row">
          <NowPlaying engine={engine} onCommand={onCommand} />
          <div className="flex flex-col gap-4 lg:w-[340px] lg:shrink-0">
            <InlineToasts />
            {!c && <LinkCard code={s?.code ?? null} expired={codeExpired} creating={host.createStatus === 'creating'} onNewCode={host.createSession} />}
            <QueueCard queue={engine.model.queue} />
            {c && cur && engine.model.queue.length === 0 && engine.model.repeat === 'off' && (
              <p className="flex items-center gap-3 px-2 text-xs text-muted">
                <Cover videoId={cur.videoId} size={24} rounded="rounded" /> Al terminar esta canción se detiene la música.
              </p>
            )}
          </div>
        </div>
      </main>
    )
  }

  return <FloatingPlayerProvider hostRef={engine.hostRef}>{content}</FloatingPlayerProvider>
}
