/**
 * Unit-aware arrow-key stepping (concept §7.1): plain dragging cannot resolve
 * the human-history ranges, so keyboard steps use a step per current readout
 * range — ±1 yr < 1000 yr · ±100 yr to 10 ka · ±10 ka to 1 Ma · ±1 Ma above;
 * Shift = ×10.
 */

import { THRESHOLDS } from './format'
import { maFromSlider, sliderFromMa, clamp01 } from './mapping'

/** Step size in Ma for the range the current age reads in. */
export function stepSizeMa(ageMa: number): number {
  if (ageMa < THRESHOLDS.YR_BP) return 1 / 1e6 // 1 year
  if (ageMa < THRESHOLDS.KA) return 100 / 1e6 // 100 years
  if (ageMa < THRESHOLDS.MA) return 10_000 / 1e6 // 10 ka
  return 1 // 1 Ma
}

/**
 * Apply one keyboard step.
 * @param s   current slider position
 * @param k   power-law exponent
 * @param dir +1 = toward today (younger), −1 = toward the past (older)
 * @param big Shift held (×10)
 * @returns new slider position, clamped to [0, 1]
 */
export function stepSlider(s: number, k: number, dir: 1 | -1, big: boolean): number {
  const ma = maFromSlider(s, k)
  const nextMa = Math.min(
    Math.max(0, ma - dir * stepSizeMa(ma) * (big ? 10 : 1)),
    maFromSlider(0, k)
  )
  return clamp01(sliderFromMa(nextMa, k))
}
