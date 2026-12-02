/**
 * Seed-file invariants (concept §7.4): the seed JSON is the curated content
 * source of truth and is upserted on every startup, so its shape and values
 * must stay sane as events are added.
 */
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { T0_MA } from '../src/time/mapping.ts'

interface SeedEvent {
  id: string
  title: string
  body: string
  fromMa: number
  toMa: number | null
  uncertaintyMa?: number | null
  importance: number
  category: string
  lat?: number | null
  lon?: number | null
  sourceUrl: string
  license: string
}

const seeds = JSON.parse(
  readFileSync(new URL('../server/data/seed-events.json', import.meta.url), 'utf8')
) as SeedEvent[]

const CATEGORIES = new Set(['geology', 'life', 'climate', 'human'])

describe('seed file invariants', () => {
  it('is non-trivial and uses unique stable ids', () => {
    expect(seeds.length).toBeGreaterThanOrEqual(50)
    expect(new Set(seeds.map((s) => s.id)).size).toBe(seeds.length)
  })

  it('has ordered ranges and ages within the timeline (0–4540 Ma)', () => {
    for (const s of seeds) {
      expect(Number.isFinite(s.fromMa)).toBe(true)
      expect(s.fromMa).toBeGreaterThanOrEqual(0)
      expect(s.fromMa).toBeLessThanOrEqual(T0_MA)
      if (s.toMa !== null) {
        expect(Number.isFinite(s.toMa)).toBe(true)
        expect(s.toMa).toBeGreaterThanOrEqual(0)
        expect(s.toMa).toBeLessThanOrEqual(s.fromMa)
      }
    }
  })

  it('carries a title, description, source, license, category and importance on every event', () => {
    for (const s of seeds) {
      expect(s.title.length).toBeGreaterThan(0)
      expect(s.body.length).toBeGreaterThan(0) // M6 detail-view description
      expect(Number.isInteger(s.importance)).toBe(true)
      expect(s.importance).toBeGreaterThanOrEqual(1)
      expect(s.importance).toBeLessThanOrEqual(5)
      expect(CATEGORIES.has(s.category)).toBe(true)
      expect(s.sourceUrl.startsWith('http')).toBe(true)
      expect(s.license.length).toBeGreaterThan(0)
    }
  })

  // M8a: the curated timeline is Earth-system history, not only life/human history.
  it('covers the Earth-system half of deep time, not just life and humans', () => {
    expect(seeds.length).toBeGreaterThanOrEqual(100)
    const earthSystem = seeds.filter((s) => s.category === 'geology' || s.category === 'climate')
    expect(earthSystem.length).toBeGreaterThanOrEqual(50)
    for (const id of [
      'nuna-assembly',
      'rodinia-assembly',
      'rodinia-breakup',
      'pangaea-breakup',
      'siberian-traps',
      'vredefort-impact',
      'petm'
    ]) {
      expect(seeds.some((s) => s.id === id)).toBe(true)
    }
  })

  it('keeps range events strictly bounded (older bound younger than the start)', () => {
    for (const s of seeds) {
      if (s.toMa !== null) expect(s.fromMa).toBeGreaterThan(s.toMa)
    }
  })

  // M8a invariants: coordinates are a present-day anchor (null when the event
  // has no single place) and uncertainty is a publication tolerance in Ma.
  it('gives valid coordinates (as a pair) and a sane uncertainty where present', () => {
    for (const s of seeds) {
      const hasLat = s.lat !== null && s.lat !== undefined
      const hasLon = s.lon !== null && s.lon !== undefined
      expect(hasLat).toBe(hasLon) // never half a coordinate
      if (hasLat) {
        expect(s.lat!).toBeGreaterThanOrEqual(-90)
        expect(s.lat!).toBeLessThanOrEqual(90)
        expect(s.lon!).toBeGreaterThanOrEqual(-180)
        expect(s.lon!).toBeLessThanOrEqual(180)
      }
      if (s.uncertaintyMa !== null && s.uncertaintyMa !== undefined) {
        expect(Number.isFinite(s.uncertaintyMa)).toBe(true)
        expect(s.uncertaintyMa).toBeGreaterThanOrEqual(0)
        // A tolerance wider than the age itself would read as "we do not know".
        expect(s.uncertaintyMa).toBeLessThanOrEqual(Math.max(s.fromMa, 1))
      }
    }
    expect(seeds.filter((s) => s.lat !== null && s.lat !== undefined).length).toBeGreaterThanOrEqual(20)
    expect(seeds.filter((s) => s.uncertaintyMa !== null && s.uncertaintyMa !== undefined).length).toBeGreaterThanOrEqual(40)
  })
})
