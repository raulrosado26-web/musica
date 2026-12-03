import { ArrowLeft, Ban, CircleOff, House, ListMusic, Pause, Play, Plug, Search, SlidersHorizontal, Unplug, WifiOff } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import Cover from '../components/Cover'
import { useToast } from '../components/Toasts'
import { Button, IconButton, Spinner, StatusScreen } from '../components/ui'
import type { NoticeKind, ThemePref } from '../lib/protocol'
import { normalizeCode } from '../lib/token'
import ControlTab from '../features/remote/ControlTab'
import QueueTab from '../features/remote/QueueTab'
import SearchTab from '../features/remote/SearchTab'
import { useOptimistic } from '../features/remote/usePlayback'
import { type Remote, useRemote } from '../features/remote/useRemote'
import Appearance from '../features/theme/Appearance'
import { useTheme } from '../features/theme/ThemeProvider'

type Tab = 'control' | 'search' | 'queue'

export default function RemotePage() {
  const params = useParams()
  const code = normalizeCode(params.code ?? '')
  const { show } = useToast()
  const onNotice = useCallback((kind: NoticeKind, text: string) => show(text, kind === 'info' ? 'info' : 'warn'), [show])
  const remote = useRemote(code, onNotice)

  if (code.length !== 5) {
    return (
      <StatusScreen icon={<CircleOff size={28} aria-hidden />} title="Este enlace no es válido">
        Escanea el QR que aparece en la lap.
      </StatusScreen>
    )
  }

  switch (remote.phase) {
    case 'claiming':
      return (
        <StatusScreen icon={<Spinner size={28} />} title="Conectando con la lap…">
          Código {code}
        </StatusScreen>
      )
    case 'claim_error': {
      const e = remote.claimError
      const title = e === 'not_found' ? 'Este código no existe o ya expiró' : e === 'rate_limited' ? 'Demasiados intentos' : 'No se pudo conectar'
      const text =
        e === 'not_found'
          ? 'Toca "Nuevo código" en la lap y vuelve a escanear el QR.'
          : e === 'rate_limited'
            ? 'Espera un minuto y vuelve a intentar.'
            : 'Revisa tu conexión a internet e intenta de nuevo.'
      return (
        <StatusScreen icon={e === 'network' ? <WifiOff size={28} aria-hidden /> : <Ban size={28} aria-hidden />} title={title} actions={e !== 'not_found' && <Button onClick={remote.claim}>Reintentar</Button>}>
          {text}
        </StatusScreen>
      )
    }
    case 'connecting':
      return <Connecting remote={remote} />
    case 'waiting':
      return (
        <StatusScreen icon={<Spinner size={28} />} title="Esperando a la lap…" actions={<Button variant="outline" onClick={remote.disconnect}>Cancelar</Button>}>
          Ya hay otro cel controlando la música. En la lap aparece la pregunta para dejarte pasar.
        </StatusScreen>
      )
    case 'denied':
    case 'kicked':
    case 'replaced':
    case 'left': {
      const map = {
        denied: ['La lap no te dejó pasar', 'Puedes volver a pedirlo cuando quieras.'],
        kicked: ['La lap te desconectó', 'Para volver a controlar la música, la lap tiene que dejarte pasar.'],
        replaced: ['Otro cel tomó el control', 'Solo un cel puede controlar la sesión a la vez.'],
        left: ['Te desconectaste', 'La música sigue sonando en la lap.'],
      } as const
      const [title, text] = map[remote.phase]
      return (
        <StatusScreen
          icon={<Unplug size={28} aria-hidden />}
          title={title}
          actions={
            <Button onClick={remote.claim}>
              <Plug size={16} aria-hidden /> Volver a conectar
            </Button>
          }
        >
          {text}
        </StatusScreen>
      )
    }
    case 'connected':
      return <RemoteApp remote={remote} />
  }
}

function Connecting({ remote }: { remote: Remote }) {
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setSlow(true), 6000)
    return () => clearTimeout(t)
  }, [])
  return (
    <StatusScreen
      icon={<Spinner size={28} />}
      title={`Conectando con ${remote.lapName}…`}
      actions={slow && <Button variant="outline" onClick={remote.claim}>Volver a intentar</Button>}
    >
      {slow ? 'La lap no responde. Revisa que la página siga abierta en la lap.' : 'Un momento.'}
    </StatusScreen>
  )
}

function useLapOnlineWithGrace(online: boolean) {
  const [shown, setShown] = useState(online)
  useEffect(() => {
    if (online) {
      setShown(true)
      return
    }
    const t = setTimeout(() => setShown(false), 3000)
    return () => clearTimeout(t)
  }, [online])
  return shown
}

function RemoteApp({ remote }: { remote: Remote }) {
  const [tab, setTab] = useState<Tab>('control')
  const [settings, setSettings] = useState(false)
  const { pref, setPref } = useTheme()
  const { state, send } = remote
  const lapOnline = useLapOnlineWithGrace(remote.lapOnline)
  const reconnecting = remote.linkStatus !== 'connected' || !lapOnline

  // El tema lo decide la lap: lo aplicamos aquí también.
  const lapTheme = state?.theme
  const lapThemeSig = lapTheme ? `${lapTheme.mode}|${lapTheme.from}|${lapTheme.to}` : ''
  useEffect(() => {
    if (lapTheme) setPref(lapTheme)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lapThemeSig, setPref])

  const changeTheme = (p: ThemePref) => {
    setPref(p)
    send({ type: 'theme', pref: p })
  }

  const [playing, setPlaying] = useOptimistic(!!state?.playing)
  const cur = state?.current

  const tabs: { id: Tab; label: string; Icon: typeof House }[] = [
    { id: 'control', label: 'Control', Icon: SlidersHorizontal },
    { id: 'search', label: 'Buscar', Icon: Search },
    { id: 'queue', label: 'Cola', Icon: ListMusic },
  ]

  return (
    <div className="mx-auto flex h-dvh max-w-[520px] flex-col">
      {reconnecting && (
        <div role="status" className="flex items-center justify-center gap-2 bg-strip px-4 py-2 text-sm font-semibold text-white">
          <Spinner size={16} /> Reconectando…
          {remote.linkStatus === 'connected' && <span className="font-normal text-strip-muted">La lap no responde</span>}
        </div>
      )}

      {settings ? (
        <div className="grow overflow-y-auto px-5 py-6">
          <Appearance
            pref={pref}
            onChange={changeTheme}
            backButton={
              <IconButton label="Volver" onClick={() => setSettings(false)}>
                <ArrowLeft size={20} aria-hidden />
              </IconButton>
            }
          />
        </div>
      ) : (
        <>
          <div className="grow overflow-y-auto overscroll-contain">
            <div hidden={tab !== 'control'} className="h-full">
              <ControlTab
                state={state}
                receivedAt={remote.receivedAt}
                lapName={remote.lapName}
                online={!reconnecting}
                send={send}
                onDisconnect={remote.disconnect}
                onSettings={() => setSettings(true)}
                onSearch={() => setTab('search')}
              />
            </div>
            <div hidden={tab !== 'search'}>
              <SearchTab send={send} />
            </div>
            <div hidden={tab !== 'queue'}>
              <QueueTab state={state} send={send} onSearch={() => setTab('search')} />
            </div>
          </div>

          {tab !== 'control' && cur && (
            <div className="mx-4 mb-2.5 flex items-center gap-1 rounded-2xl bg-strip py-2 pr-2 pl-3 text-white">
              <button type="button" onClick={() => setTab('control')} className="flex min-h-11 min-w-0 grow items-center gap-3 text-left" aria-label={`Ir al control: ${cur.title}`}>
                <Cover videoId={cur.videoId} size={40} />
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-sm font-semibold">{cur.title}</span>
                  <span className="truncate text-xs text-strip-muted">
                    {playing ? 'Sonando' : 'En pausa'} en {remote.lapName}
                  </span>
                </span>
              </button>
              <button
                type="button"
                aria-label={playing ? 'Pausar' : 'Reproducir'}
                className="grid size-11 shrink-0 place-items-center rounded-xl text-accent"
                onClick={() => {
                  setPlaying(!playing)
                  send({ type: playing ? 'pause' : 'play' })
                }}
              >
                {playing ? <Pause size={22} fill="currentColor" aria-hidden /> : <Play size={22} fill="currentColor" aria-hidden />}
              </button>
            </div>
          )}

          <nav aria-label="Secciones" className="grid grid-cols-3 border-t border-line bg-card px-3 pt-2 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
            {tabs.map(({ id, label, Icon }) => {
              const active = tab === id
              return (
                <button
                  key={id}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => setTab(id)}
                  className={`flex min-h-11 flex-col items-center gap-1 p-2 text-xs font-semibold ${active ? 'text-ink' : 'text-muted'}`}
                >
                  <span className={`grid h-7 w-11 place-items-center rounded-full ${active ? 'bg-accent text-on-accent' : ''}`}>
                    <Icon size={18} aria-hidden />
                  </span>
                  {label}
                </button>
              )
            })}
          </nav>
        </>
      )}
    </div>
  )
}
