import Cover from '../../components/Cover'
import { Button } from '../../components/ui'
import { formatDuration, pluralCanciones } from '../../lib/format'
import type { QueueItem } from '../../lib/protocol'
import QrCode from '../session/QrCode'
import { ShortLink, remoteUrl } from './PairingScreen'

const SHOW = 6

export function QueueCard({ queue }: { queue: QueueItem[] }) {
  return (
    <section aria-labelledby="queue-title" className="flex flex-col gap-3.5 rounded-[20px] border border-line bg-card p-6">
      <div className="flex items-baseline justify-between">
        <h2 id="queue-title" className="font-display text-lg font-semibold">
          Sigue en la cola
        </h2>
        <span className="text-xs text-muted">{pluralCanciones(queue.length)}</span>
      </div>
      {queue.length === 0 ? (
        <p className="rounded-xl bg-subtle px-4 py-6 text-center text-sm text-muted">La cola está vacía.</p>
      ) : (
        <ol className="flex flex-col gap-2">
          {queue.slice(0, SHOW).map((q) => (
            <li key={q.uid} className="flex items-center gap-3 rounded-xl bg-subtle p-2">
              <Cover videoId={q.videoId} size={40} />
              <span className="flex min-w-0 grow flex-col gap-0.5">
                <span className="truncate text-sm font-semibold">{q.title}</span>
                <span className="truncate text-xs text-muted">{q.artist}</span>
              </span>
              <span className="text-xs text-muted tabular-nums">{formatDuration(q.durationSec)}</span>
            </li>
          ))}
          {queue.length > SHOW && <li className="px-2 text-xs text-muted">y {pluralCanciones(queue.length - SHOW)} más</li>}
        </ol>
      )}
      <span className="mt-auto pt-1 text-xs text-muted">Agrega canciones desde el cel.</span>
    </section>
  )
}

export function LinkCard({ code, expired, onNewCode, creating }: { code: string | null; expired: boolean; onNewCode: () => void; creating: boolean }) {
  return (
    <section aria-labelledby="link-title" className="flex flex-col items-center gap-4 rounded-[20px] border border-line bg-card p-6 text-center">
      <h2 id="link-title" className="self-start font-display text-lg font-semibold">
        Vincula un cel
      </h2>
      {code ? (
        <>
          <QrCode url={remoteUrl(code)} size={170} dimmed={expired} />
          {expired ? <p className="text-sm text-muted">El código expiró.</p> : <ShortLink code={code} size="sm" />}
        </>
      ) : (
        <p className="text-sm text-muted">Preparando el código…</p>
      )}
      <p className="text-xs text-muted">Escanea el QR para controlar la música desde el cel.</p>
      {(expired || !code) && (
        <Button onClick={onNewCode} disabled={creating}>
          Nuevo código
        </Button>
      )}
    </section>
  )
}
