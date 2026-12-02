import { describe, expect, it } from 'vitest'
import {
  selectVisible,
  emptyState,
  LINGER_S,
  MIN_DISPLAY_MS,
  MAX_VISIBLE
} from '../src/panel/visibleEvents'
import { sliderFromMa, K_DEFAULT, K_PRESETS } from '../src/time/mapping'
import type { EpochEvent } from '../src/data/events'

const K = K_DEFAULT
const NOW = 1_000_000

const point = (id: string, ma: number, importance: EpochEvent['importance'] = 3): EpochEvent => ({
  id,
  title: id,
  body: null,
  sourceUrl: null,
  license: null,
  fromMa: ma,
  toMa: null,
  uncertaintyMa: null,
  lat: null,
  lon: null,
  importance,
  category: 'life',
  userSubmitted: false
})

const range = (
  id: string,
  fromMa: number,
  toMa: number,
  importance: EpochEvent['importance'] = 3
): EpochEvent => ({
  id,
  title: id,
  body: null,
  sourceUrl: null,
  license: null,
  fromMa,
  toMa,
  uncertaintyMa: null,
  lat: null,
  lon: null,
  importance,
  category: 'climate',
  userSubmitted: false
})

describe('event panel selection', () => {
  it('range events are active while toMa ≤ t ≤ fromMa', () => {
    const ev = range('r', 717, 660)
    expect(selectVisible([ev], sliderFromMa(700, K), K, NOW, emptyState()).visible).toHaveLength(1)
    expect(selectVisible([ev], sliderFromMa(800, K), K, NOW, emptyState()).visible).toHaveLength(0) // not reached yet
    expect(selectVisible([ev], sliderFromMa(600, K), K, NOW, emptyState()).visible).toHaveLength(0) // already passed
  })

  it('range visibility holds at every k preset (M6)', () => {
    const ev = range('r', 717, 660)
    for (const k of K_PRESETS) {
      expect(selectVisible([ev], sliderFromMa(700, k), k, NOW, emptyState()).visible).toHaveLength(1)
      expect(selectVisible([ev], sliderFromMa(800, k), k, NOW, emptyState()).visible).toHaveLength(0) // not reached yet
      expect(selectVisible([ev], sliderFromMa(600, k), k, NOW, emptyState()).visible).toHaveLength(0) // already passed
    }
  })

  it('point events linger in slider space after being passed', () => {
    const ev = point('p', 66)
    const s0 = sliderFromMa(66, K)
    expect(selectVisible([ev], s0 - 1e-4, K, NOW, emptyState()).visible).toHaveLength(0) // not reached yet
    expect(selectVisible([ev], s0, K, NOW, emptyState()).visible).toHaveLength(1)
    expect(selectVisible([ev], s0 + LINGER_S, K, NOW, emptyState()).visible).toHaveLength(1) // still lingering
    expect(selectVisible([ev], s0 + LINGER_S + 1e-4, K, NOW, emptyState()).visible).toHaveLength(0)
  })

  it('hysteresis keeps an event visible for the minimum display time', () => {
    const ev = point('p', 66)
    const state = emptyState()
    state.since.set('p', NOW - MIN_DISPLAY_MS / 2)
    const sPast = sliderFromMa(66, K) + LINGER_S + 1e-4
    expect(selectVisible([ev], sPast, K, NOW, state).visible).toHaveLength(1) // held by hysteresis
    state.since.set('p', NOW - MIN_DISPLAY_MS - 1)
    expect(selectVisible([ev], sPast, K, NOW, state).visible).toHaveLength(0) // expired
  })

  it('caps the visible count and fills by importance', () => {
    const events: EpochEvent[] = []
    for (let i = 0; i < 8; i++) {
      events.push(point(`e${i}`, 100 - i, (1 + (i % 5)) as EpochEvent['importance']))
    }
    // Hand-build hysteresis state so all 8 count as visible, then scrub away.
    const state = emptyState()
    for (const ev of events) state.since.set(ev.id, NOW - 1) // all within min display
    const { visible } = selectVisible(events, sliderFromMa(4500, K), K, NOW, state)
    expect(visible).toHaveLength(MAX_VISIBLE)
    const importances = visible.map((e) => e.importance)
    expect([...importances].sort((a, b) => b - a)).toEqual(importances) // importance order
  })

  it('reports an empty set when nothing is around', () => {
    const { visible, state } = selectVisible([point('p', 66)], sliderFromMa(3000, K), K, NOW, emptyState())
    expect(visible).toHaveLength(0)
    expect(state.since.size).toBe(0)
  })

  it('flags pendingFlush while stale hysteresis entries linger, cleared by a trailing pass', () => {
    const evs = [point('a', 500, 5)]
    const s0 = sliderFromMa(500, K)

    // Active at the slider position: no stale entries.
    const r1 = selectVisible(evs, s0, K, NOW, emptyState())
    expect(r1.visible.map((e) => e.id)).toEqual(['a'])
    expect(r1.pendingFlush).toBe(false)

    // Jump away: 'a' is no longer active but kept by hysteresis → pending.
    const r2 = selectVisible(evs, s0 + 0.1, K, NOW + 100, r1.state)
    expect(r2.visible.map((e) => e.id)).toEqual(['a'])
    expect(r2.pendingFlush).toBe(true)

    // Trailing pass after MIN_DISPLAY_MS: the stale entry is pruned.
    const r3 = selectVisible(evs, s0 + 0.1, K, NOW + 100 + MIN_DISPLAY_MS + 1, r2.state)
    expect(r3.visible).toHaveLength(0)
    expect(r3.pendingFlush).toBe(false)
  })
})
