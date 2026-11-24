import { describe, expect, it, afterEach, vi } from 'vitest'
import {
  MOBILE_BREAKPOINT,
  mobileQuery,
  parseRotation,
  defaultRotation,
  loadStoredRotation,
  saveStoredRotation,
  rotationAdjustable,
  type DeviceEnv
} from '../src/state/rotationSetting'

/** In-memory localStorage stand-in for unit tests. */
function fakeStorage() {
  const map = new Map<string, string>()
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, String(value))
    }
  }
}

const DESKTOP: DeviceEnv = { mobile: false, reducedMotion: false }
const MOBILE: DeviceEnv = { mobile: true, reducedMotion: false }
const REDUCED: DeviceEnv = { mobile: false, reducedMotion: true }

afterEach(() => vi.unstubAllGlobals())

describe('rotation setting (M7)', () => {
  it('parses only 1 and 0', () => {
    expect(parseRotation('1')).toBe(true)
    expect(parseRotation('0')).toBe(false)
    expect(parseRotation(null)).toBeNull()
    expect(parseRotation('')).toBeNull()
    expect(parseRotation('true')).toBeNull()
    expect(parseRotation('2')).toBeNull()
    expect(parseRotation('abc')).toBeNull()
  })

  it('the mobile device class uses the CSS bottom-sheet breakpoint', () => {
    let asked = ''
    vi.stubGlobal('window', {
      matchMedia: (q: string) => {
        asked = q
        return { matches: false, media: q }
      }
    })
    const mq = mobileQuery()
    expect(MOBILE_BREAKPOINT).toBe(720)
    expect(asked).toBe('(max-width: 720px)')
    expect(mq.media).toBe('(max-width: 720px)')
  })

  it('defaults: on for desktop/tablet, off for mobile and for reduced motion', () => {
    expect(defaultRotation(DESKTOP)).toBe(true)
    expect(defaultRotation(MOBILE)).toBe(false)
    expect(defaultRotation(REDUCED)).toBe(false)
    expect(defaultRotation({ mobile: true, reducedMotion: true })).toBe(false)
  })

  it('defaults to the device default when nothing is stored', () => {
    vi.stubGlobal('localStorage', fakeStorage())
    expect(loadStoredRotation(DESKTOP)).toBe(true)
    expect(loadStoredRotation(MOBILE)).toBe(false)
    expect(loadStoredRotation(REDUCED)).toBe(false)
  })

  it('round-trips through localStorage', () => {
    vi.stubGlobal('localStorage', fakeStorage())
    saveStoredRotation(false)
    expect(loadStoredRotation(DESKTOP)).toBe(false)
    saveStoredRotation(true)
    expect(loadStoredRotation(MOBILE)).toBe(true) // an explicit choice beats the mobile default
  })

  it('falls back to the device default for corrupt values and broken storage', () => {
    vi.stubGlobal('localStorage', { getItem: () => 'maybe', setItem: () => {} })
    expect(loadStoredRotation(DESKTOP)).toBe(true)
    expect(loadStoredRotation(MOBILE)).toBe(false)
    // localStorage.getItem missing entirely → TypeError, caught
    vi.stubGlobal('localStorage', { setItem: () => {} })
    expect(loadStoredRotation(DESKTOP)).toBe(true)
  })

  it('the control is only adjustable when reduced motion is not requested', () => {
    expect(rotationAdjustable(DESKTOP)).toBe(true)
    expect(rotationAdjustable(MOBILE)).toBe(true)
    expect(rotationAdjustable(REDUCED)).toBe(false)
  })
})
