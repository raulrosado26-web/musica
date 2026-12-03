import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

/**
 * El iframe de YouTube se recarga si se mueve en el DOM. Por eso vive en un solo
 * contenedor (portal a <body>) y se coloca encima del "slot" de la vista actual.
 * Nunca se oculta mientras hay algo sonando: si no hay slot (pantalla de
 * vincular, sin canción), queda fuera de la vista.
 */
type Ctx = { setSlot: (el: HTMLElement | null) => void }
const SlotCtx = createContext<Ctx>({ setSlot: () => {} })

export function PlayerSlot({ className = '' }: { className?: string }) {
  const { setSlot } = useContext(SlotCtx)
  const ref = useCallback((el: HTMLDivElement | null) => setSlot(el), [setSlot])
  return <div ref={ref} className={`rounded-2xl bg-strip ${className}`} />
}

export function FloatingPlayerProvider({ hostRef, children }: { hostRef: (el: HTMLDivElement | null) => void; children: ReactNode }) {
  const [slot, setSlotState] = useState<HTMLElement | null>(null)
  const boxRef = useRef<HTMLDivElement>(null)
  const setSlot = useCallback((el: HTMLElement | null) => setSlotState(el), [])

  const place = useCallback(() => {
    const box = boxRef.current
    if (!box) return
    if (!slot || !slot.isConnected) {
      Object.assign(box.style, { left: '-10000px', top: '0px', width: '320px', height: '320px' })
      return
    }
    const r = slot.getBoundingClientRect()
    Object.assign(box.style, {
      left: `${r.left + window.scrollX}px`,
      top: `${r.top + window.scrollY}px`,
      width: `${r.width}px`,
      height: `${r.height}px`,
    })
  }, [slot])

  useLayoutEffect(place, [place])
  useEffect(() => {
    const ro = new ResizeObserver(place)
    if (slot) ro.observe(slot)
    ro.observe(document.body)
    window.addEventListener('resize', place)
    const iv = setInterval(place, 250) // por si algo arriba cambia de tamaño
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', place)
      clearInterval(iv)
    }
  }, [place, slot])

  return (
    <SlotCtx.Provider value={{ setSlot }}>
      {children}
      {createPortal(
        <div ref={boxRef} className="absolute z-10 overflow-hidden rounded-2xl bg-black" style={{ left: -10000, top: 0, width: 320, height: 320 }}>
          <div ref={hostRef} className="size-full [&_iframe]:block [&_iframe]:size-full" />
        </div>,
        document.body,
      )}
    </SlotCtx.Provider>
  )
}
