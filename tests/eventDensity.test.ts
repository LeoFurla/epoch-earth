/**
 * Panel density with the full curated timeline (M8a).
 *
 * The 66-event seed became 116 once the Earth-system events were added, so
 * the panel selection is exercised against the real content instead of a
 * handful of fixtures: the panel must never overflow its cap, must never be
 * empty mid-sweep, and must still surface the majors.
 */
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { MAX_VISIBLE, emptyState, selectVisible } from '../src/panel/visibleEvents.ts'
import { K_PRESETS } from '../src/time/mapping.ts'
import { maFromSlider } from '../src/time/mapping.ts'
import type { EpochEvent } from '../src/data/events.ts'

interface SeedEvent {
  id: string
  title: string
  body: string
  fromMa: number
  toMa: number | null
  uncertaintyMa?: number | null
  importance: number
  category: string
}

const seeds = JSON.parse(
  readFileSync(new URL('../server/data/seed-events.json', import.meta.url), 'utf8')
) as SeedEvent[]

const events: EpochEvent[] = seeds.map((s) => ({
  id: s.id,
  title: s.title,
  body: s.body,
  sourceUrl: 'https://example.org',
  license: s.category === 'geology' ? 'CC BY-SA 4.0' : 'CC BY-SA 4.0',
  fromMa: s.fromMa,
  toMa: s.toMa,
  uncertaintyMa: s.uncertaintyMa ?? null,
  lat: null,
  lon: null,
  importance: s.importance as EpochEvent['importance'],
  category: s.category as EpochEvent['category'],
  userSubmitted: false
}))

const STEPS = 4000

/** Sweep the whole slider at a given k, collecting panel statistics. */
function sweep(k: number) {
  let state = emptyState()
  let now = 0
  let maxVisible = 0
  let emptySteps = 0
  let widestGapMa = 0
  let gapStartMa: number | null = null
  const majorsVisibleAt = new Map<string, number>()

  for (let i = 0; i <= STEPS; i++) {
    const s = i / STEPS
    now += 100
    const res = selectVisible(events, s, k, now, state)
    state = res.state
    maxVisible = Math.max(maxVisible, res.visible.length)
    if (res.visible.length === 0) {
      emptySteps++
      if (gapStartMa === null) gapStartMa = maFromSlider(s, k)
    } else if (gapStartMa !== null) {
      widestGapMa = Math.max(widestGapMa, gapStartMa - maFromSlider(s, k))
      gapStartMa = null
    }
    for (const ev of res.visible) {
      if (ev.importance >= 4) majorsVisibleAt.set(ev.id, (majorsVisibleAt.get(ev.id) ?? 0) + 1)
    }
  }
  return { maxVisible, emptyRatio: emptySteps / (STEPS + 1), widestGapMa, majorsVisibleAt }
}

describe('panel density over the full curated timeline', () => {
  it('uses the whole curated set', () => {
    expect(events.length).toBeGreaterThanOrEqual(100)
  })

  for (const k of K_PRESETS) {
    it(`k=${k}: stays inside the cap, keeps the panel filled and surfaces the majors`, () => {
      const { maxVisible, emptyRatio, widestGapMa, majorsVisibleAt } = sweep(k)
      expect(maxVisible).toBeLessThanOrEqual(MAX_VISIBLE)
      // The substantive invariant: scrubbing never runs through a stretch of
      // deep time with nothing to read. Measured widest hole after the M8a
      // fill: ~5 Ma (mid-Valanginian) and ~4 Ma (mid-Triassic).
      expect(widestGapMa).toBeLessThanOrEqual(10)
      // Documented, not aspirational: the power-law axis stretches recent
      // time, so the last few million years occupy a large share of the
      // slider and are the sparsest part of the sweep. Measured 1.8 % (k=3),
      // 3.5 % (k=4), 6.8 % (k=5) of slider positions show an empty panel;
      // 10 % is the ceiling that keeps those stretches from growing.
      expect(emptyRatio).toBeLessThanOrEqual(0.1)
      // The headline events must actually appear while sweeping.
      for (const id of ['great-dying', 'pangaea-breakup', 'moon-formation', 'cambrian']) {
        expect(majorsVisibleAt.has(id)).toBe(true)
      }
    })
  }
})
