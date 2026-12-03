import { ListPlus, Play, Search, SearchX } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import Cover from '../../components/Cover'
import { useToast } from '../../components/Toasts'
import { Spinner } from '../../components/ui'
import { backend, BackendError } from '../../lib/backend'
import { formatDuration } from '../../lib/format'
import type { Command, SearchResult, SearchType, Track } from '../../lib/protocol'

const CHIPS: { id: SearchType; label: string }[] = [
  { id: 'songs', label: 'Canciones' },
  { id: 'albums', label: 'Álbumes' },
  { id: 'playlists', label: 'Playlists' },
]

type Status = 'idle' | 'loading' | 'done' | 'error'

function errorText(e: unknown) {
  const code = e instanceof BackendError ? e.code : 'network'
  if (code === 'quota') return 'Se acabó la cuota de búsquedas de YouTube por hoy. Intenta mañana.'
  if (code === 'rate_limited') return 'Demasiadas búsquedas seguidas. Espera un momento.'
  if (code === 'network') return 'Sin conexión. Revisa tu internet e intenta de nuevo.'
  return 'No se pudo buscar. Intenta de nuevo.'
}

export default function SearchTab({ send }: { send: (c: Command) => void }) {
  const { show } = useToast()
  const [q, setQ] = useState('')
  const [type, setType] = useState<SearchType>('songs')
  const [status, setStatus] = useState<Status>('idle')
  const [results, setResults] = useState<SearchResult[]>([])
  const [error, setError] = useState('')
  const [lastQ, setLastQ] = useState('')
  const [busy, setBusy] = useState<string | null>(null)

  async function run(query: string, t: SearchType) {
    const clean = query.trim()
    if (!clean) return
    setStatus('loading')
    setLastQ(clean)
    try {
      setResults(await backend.search(clean, t))
      setStatus('done')
    } catch (e) {
      setError(errorText(e))
      setStatus('error')
    }
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    ;(document.activeElement as HTMLElement | null)?.blur() // cierra el teclado
    void run(q, type)
  }

  const pickType = (t: SearchType) => {
    setType(t)
    if (lastQ) void run(lastQ, t)
  }

  async function act(r: SearchResult, mode: 'enqueue' | 'playNow') {
    if (r.kind === 'video') {
      send({ type: mode, tracks: [r.track] })
      show(mode === 'enqueue' ? `«${r.track.title}» se agregó a la cola` : `Reproduciendo «${r.track.title}» en la lap`, 'ok')
      return
    }
    setBusy(`${r.playlistId}:${mode}`)
    try {
      let tracks: Track[] = await backend.playlistItems(r.playlistId)
      if (r.isAlbum) tracks = tracks.map((t) => ({ ...t, album: t.album ?? r.title }))
      if (!tracks.length) {
        show('Esta lista no tiene canciones que se puedan reproducir.', 'warn')
        return
      }
      send({ type: mode, tracks })
      show(mode === 'enqueue' ? `Se agregaron ${tracks.length} canciones a la cola` : `Reproduciendo «${r.title}» en la lap`, 'ok')
    } catch (e) {
      show(errorText(e), 'warn')
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="flex flex-col gap-3 px-6 pt-6 pb-4">
      <h1 className="font-display text-[26px] font-bold">Buscar</h1>
      <form role="search" onSubmit={onSubmit}>
        <label className="flex h-[52px] items-center gap-2.5 rounded-[14px] border border-line bg-card px-3.5 focus-within:border-ink">
          <Search size={20} aria-hidden className="text-muted" />
          <span className="sr-only">Buscar canciones</span>
          <input
            type="search"
            enterKeyHint="search"
            autoComplete="off"
            placeholder="Canción, artista o álbum"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="min-w-0 grow bg-transparent text-base text-ink outline-none placeholder:text-muted"
          />
        </label>
      </form>
      <div className="flex gap-2" role="group" aria-label="Tipo de resultado">
        {CHIPS.map((c) => (
          <button
            key={c.id}
            type="button"
            aria-pressed={type === c.id}
            onClick={() => pickType(c.id)}
            className={`min-h-11 rounded-full px-3.5 text-[13px] font-semibold transition ${
              type === c.id ? 'bg-ink text-bg' : 'border border-chip-line bg-chip text-chip-ink'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      <div aria-live="polite" aria-busy={status === 'loading'}>
        {status === 'idle' && (
          <div className="flex flex-col items-center gap-3 py-14 text-center text-muted">
            <Search size={36} aria-hidden />
            <p className="font-display text-lg font-semibold text-ink">Busca algo para empezar</p>
            <p className="text-sm">Escribe una canción o un artista y toca Buscar en el teclado.</p>
          </div>
        )}
        {status === 'loading' && (
          <div className="flex items-center justify-center gap-2 py-14 text-muted">
            <Spinner /> Buscando…
          </div>
        )}
        {status === 'error' && <p className="py-10 text-center text-muted">{error}</p>}
        {status === 'done' && results.length === 0 && (
          <div className="flex flex-col items-center gap-3 py-14 text-center text-muted">
            <SearchX size={36} aria-hidden />
            <p>No encontramos resultados para «{lastQ}».</p>
          </div>
        )}
        {status === 'done' && results.length > 0 && (
          <ul className="flex flex-col gap-3">
            {results.map((r) => {
              const key = r.kind === 'video' ? r.track.videoId : r.playlistId
              const title = r.kind === 'video' ? r.track.title : r.title
              const sub =
                r.kind === 'video'
                  ? [r.track.artist, formatDuration(r.track.durationSec)].filter(Boolean).join(' · ')
                  : `${r.isAlbum ? 'Álbum' : 'Playlist'} · ${r.channel}`
              return (
                <li key={key} className="flex items-center gap-3 rounded-[14px] border border-line bg-card py-2 pr-2 pl-2.5">
                  <Cover videoId={r.kind === 'video' ? r.track.videoId : undefined} src={r.kind === 'playlist' ? r.thumbnail : undefined} size={44} />
                  <span className="flex min-w-0 grow flex-col gap-0.5">
                    <span className="truncate text-sm font-semibold">{title}</span>
                    <span className="truncate text-xs text-muted">{sub}</span>
                  </span>
                  <button
                    type="button"
                    aria-label={`Agregar a la cola: ${title}`}
                    title="Agregar a la cola"
                    disabled={!!busy}
                    onClick={() => act(r, 'enqueue')}
                    className="grid size-11 shrink-0 place-items-center rounded-xl border border-line bg-card text-ink disabled:opacity-50"
                  >
                    {busy === `${key}:enqueue` ? <Spinner size={18} /> : <ListPlus size={20} aria-hidden />}
                  </button>
                  <button
                    type="button"
                    aria-label={`Reproducir en la lap: ${title}`}
                    title="Reproducir en la lap"
                    disabled={!!busy}
                    onClick={() => act(r, 'playNow')}
                    className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent text-on-accent disabled:opacity-50"
                  >
                    {busy === `${key}:playNow` ? <Spinner size={18} /> : <Play size={18} fill="currentColor" aria-hidden />}
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </div>
  )
}
