import { describe, expect, it } from 'vitest'
import { inLightWindow, msUntilNextSwitch, resolveTheme, stepMinutes } from './theme'

describe('tema por horario', () => {
  const pref = { mode: 'auto' as const, from: 420, to: 1080 } // 7:00 am a 6:00 pm

  it('claro dentro del horario, oscuro fuera', () => {
    expect(resolveTheme(pref, 420)).toBe('light')
    expect(resolveTheme(pref, 1079)).toBe('light')
    expect(resolveTheme(pref, 1080)).toBe('dark')
    expect(resolveTheme(pref, 60)).toBe('dark')
  })

  it('horario que cruza la medianoche', () => {
    expect(inLightWindow(23 * 60, 22 * 60, 6 * 60)).toBe(true)
    expect(inLightWindow(3 * 60, 22 * 60, 6 * 60)).toBe(true)
    expect(inLightWindow(12 * 60, 22 * 60, 6 * 60)).toBe(false)
  })

  it('modo fijo ignora el horario', () => {
    expect(resolveTheme({ ...pref, mode: 'dark' }, 600)).toBe('dark')
    expect(resolveTheme({ ...pref, mode: 'light' }, 1300)).toBe('light')
    expect(msUntilNextSwitch({ ...pref, mode: 'dark' })).toBeNull()
  })

  it('calcula cuánto falta para el siguiente cambio', () => {
    const d = new Date(2026, 11, 3, 17, 59, 30)
    expect(msUntilNextSwitch(pref, d)).toBe(30_000)
  })

  it('los botones mueven de 30 en 30 y dan la vuelta al día', () => {
    expect(stepMinutes(pref, 'from', 30).from).toBe(450)
    expect(stepMinutes({ ...pref, to: 0 }, 'to', -30).to).toBe(1410)
    // no deja que desde y hasta sean iguales
    expect(stepMinutes({ ...pref, from: 1050 }, 'from', 30).from).toBe(1050)
  })
})
