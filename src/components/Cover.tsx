import { Music2 } from 'lucide-react'
import { useState } from 'react'
import { thumbnailUrl } from '../lib/format'

/**
 * Carátula cuadrada a partir de la miniatura de YouTube. hqdefault trae franjas
 * negras arriba y abajo; el zoom de 1.34 las recorta para que se vea cuadrada.
 */
export default function Cover({ videoId, src, size, className = '', rounded = 'rounded-lg' }: { videoId?: string; src?: string; size?: number; className?: string; rounded?: string }) {
  const [failed, setFailed] = useState(false)
  const url = src ?? (videoId ? thumbnailUrl(videoId) : undefined)
  const style = size ? { width: size, height: size } : undefined
  return (
    <span aria-hidden className={`relative block shrink-0 overflow-hidden bg-strip ${rounded} ${className}`} style={style}>
      {url && !failed ? (
        <img src={url} alt="" loading="lazy" onError={() => setFailed(true)} className="size-full scale-[1.34] object-cover" />
      ) : (
        <span className="grid size-full place-items-center text-accent">
          <Music2 className="size-1/2 max-h-12 max-w-12" />
        </span>
      )}
    </span>
  )
}
