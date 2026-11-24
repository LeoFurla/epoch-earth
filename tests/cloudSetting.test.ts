import { describe, expect, it, afterEach, vi } from 'vitest'
import { parseClouds, loadStoredClouds, saveStoredClouds } from '../src/state/cloudSetting'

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

describe('cloud setting (persisted in M7)', () => {
  it('parses only 1 and 0', () => {
    expect(parseClouds('1')).toBe(true)
    expect(parseClouds('0')).toBe(false)
    expect(parseClouds(null)).toBeNull()
    expect(parseClouds('')).toBeNull()
    expect(parseClouds('off')).toBeNull()
  })

  it('defaults to on when nothing is stored', () => {
    vi.stubGlobal('localStorage', fakeStorage())
    expect(loadStoredClouds()).toBe(true)
  })

  it('round-trips through localStorage, including an explicit off', () => {
    vi.stubGlobal('localStorage', fakeStorage())
    saveStoredClouds(false)
    expect(loadStoredClouds()).toBe(false)
    saveStoredClouds(true)
    expect(loadStoredClouds()).toBe(true)
  })

  it('falls back to the default for corrupt values and broken storage', () => {
    vi.stubGlobal('localStorage', { getItem: () => 'yes', setItem: () => {} })
    expect(loadStoredClouds()).toBe(true)
    vi.stubGlobal('localStorage', { setItem: () => {} })
    expect(loadStoredClouds()).toBe(true)
  })
})
