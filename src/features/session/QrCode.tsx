import QRCode from 'qrcode'
import { useEffect, useState } from 'react'

/** QR generado en el cliente. Siempre oscuro sobre blanco para que la cámara lo lea. */
export default function QrCode({ url, size, dimmed }: { url: string; size: number; dimmed?: boolean }) {
  const [svg, setSvg] = useState('')
  useEffect(() => {
    let alive = true
    QRCode.toString(url, { type: 'svg', margin: 0, errorCorrectionLevel: 'M', color: { dark: '#17191E', light: '#FFFFFF' } })
      .then((s) => alive && setSvg(s))
      .catch(() => alive && setSvg(''))
    return () => {
      alive = false
    }
  }, [url])
  return (
    <div className="rounded-2xl border-2 border-[#17191E] bg-white p-4">
      <div
        role="img"
        aria-label={`Código QR para abrir el control remoto en ${url}`}
        className={`transition-opacity [&>svg]:size-full ${dimmed ? 'opacity-15' : ''}`}
        style={{ width: size, height: size }}
        dangerouslySetInnerHTML={{ __html: svg }}
      />
    </div>
  )
}
