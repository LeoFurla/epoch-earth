import { describe, expect, it, afterEach, vi } from 'vitest'
import {
  initialPaleo,
  loadStoredPaleo,
  parsePaleo,
  saveStoredPaleo
} from '../src/state/paleoSetting'

function fakeStorage() {
  const map = new Map<string, string>()
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, String(value))
    }
  }
}

afterEach(() => vi.unstubAllGlobals())

describe('paleo (ancient geography) setting (V2.0a)', () => {
  it('parses only 1 and 0', () => {
    expect(parsePaleo('1')).toBe(true)
    expect(parsePaleo('0')).toBe(false)
    expect(parsePaleo(null)).toBeNull()
    expect(parsePaleo('')).toBeNull()
    expect(parsePaleo('true')).toBeNull()
  })

  it('defaults ON — on every device class (a keyframe is not an animation)', () => {
    vi.stubGlobal('localStorage', fakeStorage())
    expect(loadStoredPaleo()).toBe(true)
  })

  it('round-trips through localStorage, including an explicit off', () => {
    vi.stubGlobal('localStorage', fakeStorage())
    saveStoredPaleo(false)
    expect(loadStoredPaleo()).toBe(false)
    saveStoredPaleo(true)
    expect(loadStoredPaleo()).toBe(true)
  })

  it('falls back to the default for corrupt values and broken storage', () => {
    vi.stubGlobal('localStorage', { getItem: () => 'yes', setItem: () => {} })
    expect(loadStoredPaleo()).toBe(true)
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('storage unavailable')
      },
      setItem: () => {
        throw new Error('storage unavailable')
      }
    })
    expect(loadStoredPaleo()).toBe(true)
    expect(() => saveStoredPaleo(false)).not.toThrow()
  })

  it('a valid ?paleo= pins the state for this load, over the stored setting', () => {
    vi.stubGlobal('localStorage', fakeStorage())
    saveStoredPaleo(true)
    expect(initialPaleo('?paleo=0')).toBe(false)
    saveStoredPaleo(false)
    expect(initialPaleo('?paleo=1')).toBe(true)
    // the pin does not rewrite the stored preference
    expect(loadStoredPaleo()).toBe(false)
  })

  it('an absent or invalid ?paleo= falls back to the stored setting', () => {
    vi.stubGlobal('localStorage', fakeStorage())
    saveStoredPaleo(false)
    expect(initialPaleo('')).toBe(false)
    expect(initialPaleo('?paleo=2')).toBe(false)
    expect(initialPaleo('?paleo=yes')).toBe(false)
    saveStoredPaleo(true)
    expect(initialPaleo('?ma=100')).toBe(true)
  })

  it('accepts a URLSearchParams as well as a query string', () => {
    vi.stubGlobal('localStorage', fakeStorage())
    saveStoredPaleo(true)
    expect(initialPaleo(new URLSearchParams('ma=100&paleo=0'))).toBe(false)
    expect(initialPaleo(new URLSearchParams('ma=100'))).toBe(true)
  })
})
