/**
 * Event panel selection (concept §7.3):
 * - point events have a "recently passed" linger window, defined in slider
 *   space so it scales with the power-law axis;
 * - ranges are active while toMa ≤ t ≤ fromMa;
 * - hysteresis / minimum display time so events don't flicker at 10×;
 * - visible count is capped and filled by importance.
 */

import type { EpochEvent } from '../data/events'
import { sliderFromMa } from '../time/mapping'

/** Slider-space linger window for point events (recently passed). */
export const LINGER_S = 0.005
/** Minimum display time once an event has appeared (ms). */
export const MIN_DISPLAY_MS = 1200
/** Maximum events shown at once. */
export const MAX_VISIBLE = 5

export interface PanelState {
  /** id → timestamp (ms) when the event first entered the visible set */
  since: Map<string, number>
}

export const emptyState = (): PanelState => ({ since: new Map() })

/**
 * Compute the events to display at slider position s.
 * Pure apart from `state` (carries the hysteresis timestamps).
 *
 * @returns visible events (capped, importance-sorted) and the updated state
 */
export function selectVisible(
  events: EpochEvent[],
  s: number,
  k: number,
  now: number,
  state: PanelState
): { visible: EpochEvent[]; state: PanelState; pendingFlush: boolean } {
  const active = new Set<string>()

  for (const ev of events) {
    const fromS = sliderFromMa(ev.fromMa, k)
    if (ev.toMa === null) {
      // Point event: happened once the sweep has passed its moment.
      if (s >= fromS && s <= fromS + LINGER_S) active.add(ev.id)
    } else {
      const toS = sliderFromMa(ev.toMa, k)
      if (s >= fromS && s <= toS) active.add(ev.id)
    }
  }

  // Hysteresis: events shown for less than MIN_DISPLAY_MS keep showing.
  const nextSince = new Map<string, number>()
  for (const [id, sinceAt] of state.since) {
    if (active.has(id) || now - sinceAt < MIN_DISPLAY_MS) nextSince.set(id, sinceAt)
  }
  for (const id of active) {
    if (!nextSince.has(id)) nextSince.set(id, now)
  }

  const visible = events
    .filter((ev) => nextSince.has(ev.id))
    .sort((a, b) => {
      if (b.importance !== a.importance) return b.importance - a.importance
      return b.fromMa - a.fromMa
    })
    .slice(0, MAX_VISIBLE)

  // Non-active entries only leave the panel on a later selectVisible call —
  // flag them so the caller can schedule that trailing pass (M5 fix: the
  // panel used to show stale events until the next slider input).
  const pendingFlush = [...nextSince.keys()].some((id) => !active.has(id))
  return { visible, state: { since: nextSince }, pendingFlush }
}
