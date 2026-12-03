/// <reference types="youtube" />

let loading: Promise<typeof YT> | null = null

/** Carga una sola vez la IFrame Player API oficial de YouTube. */
export function loadYouTubeApi(): Promise<typeof YT> {
  if (window.YT?.Player) return Promise.resolve(window.YT)
  if (loading) return loading
  loading = new Promise((resolve, reject) => {
    const w = window as unknown as { onYouTubeIframeAPIReady?: () => void }
    const prev = w.onYouTubeIframeAPIReady
    w.onYouTubeIframeAPIReady = () => {
      prev?.()
      resolve(window.YT)
    }
    const s = document.createElement('script')
    s.src = 'https://www.youtube.com/iframe_api'
    s.async = true
    s.onerror = () => {
      loading = null
      reject(new Error('No se pudo cargar el reproductor de YouTube'))
    }
    document.head.appendChild(s)
  })
  return loading
}

/** Códigos de error del reproductor → mensaje para el cel. */
export function playerErrorText(code: number): string {
  if (code === 101 || code === 150 || code === 153) return 'su dueño no permite reproducirlo fuera de YouTube'
  if (code === 100) return 'el video ya no existe o es privado'
  if (code === 2) return 'el enlace no es válido'
  return 'no se pudo reproducir'
}
