import { describe, expect, it, afterEach, vi } from 'vitest'
import { parseK, initialK, loadStoredK, saveStoredK } from '../src/state/kSetting'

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

afterEach(() => vi.unstubAllGlobals())

describe('k setting (M6)', () => {
  it('parses only the 3/4/5 presets', () => {
    expect(parseK('3')).toBe(3)
    expect(parseK('4')).toBe(4)
    expect(parseK('5')).toBe(5)
    expect(parseK(null)).toBeNull()
    expect(parseK('')).toBeNull()
    expect(parseK('2')).toBeNull()
    expect(parseK('6')).toBeNull()
    expect(parseK('4.5')).toBeNull()
    expect(parseK('abc')).toBeNull()
  })

  it('defaults to 4 when nothing is stored', () => {
    vi.stubGlobal('localStorage', fakeStorage())
    expect(loadStoredK()).toBe(4)
  })

  it('round-trips through localStorage', () => {
    vi.stubGlobal('localStorage', fakeStorage())
    saveStoredK(5)
    expect(loadStoredK()).toBe(5)
    saveStoredK(3)
    expect(loadStoredK()).toBe(3)
  })

  it('falls back to the default for corrupt values and broken storage', () => {
    vi.stubGlobal('localStorage', { getItem: () => '9', setItem: () => {} })
    expect(loadStoredK()).toBe(4)
    // localStorage.getItem missing entirely → TypeError, caught
    vi.stubGlobal('localStorage', { setItem: () => {} })
    expect(loadStoredK()).toBe(4)
  })

  it('initialK: a valid ?k= wins, invalid ones fall back to the stored value', () => {
    vi.stubGlobal('localStorage', fakeStorage())
    saveStoredK(5)
    expect(initialK('?k=3')).toBe(3)
    expect(initialK('?k=9')).toBe(5)
    expect(initialK('?other=1')).toBe(5)
  })
})
