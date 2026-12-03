/** Nombre legible del cel, p. ej. "iPhone" o "Pixel 8". */
export async function getDeviceName(): Promise<string> {
  const ua = navigator.userAgent
  type UAData = { getHighEntropyValues?: (h: string[]) => Promise<{ model?: string }> }
  const uaData = (navigator as unknown as { userAgentData?: UAData }).userAgentData
  try {
    const hi = await uaData?.getHighEntropyValues?.(['model'])
    if (hi?.model) return hi.model
  } catch {
    /* sin datos de modelo */
  }
  if (/iPhone/.test(ua)) return 'iPhone'
  if (/iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'iPad'
  if (/Android/.test(ua)) return 'Cel Android'
  return 'Cel'
}

/** Nombre legible de la lap, p. ej. "Mac" o "PC con Windows". */
export function getLapName(): string {
  const ua = navigator.userAgent
  if (/CrOS/.test(ua)) return 'Chromebook'
  if (/Macintosh|Mac OS X/.test(ua)) return 'Mac'
  if (/Windows/.test(ua)) return 'PC con Windows'
  if (/Linux/.test(ua)) return 'Lap con Linux'
  return 'Lap'
}
