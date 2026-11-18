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
  importance: number
  category: string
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
})
