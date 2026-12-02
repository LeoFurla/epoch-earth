import { describe, expect, it } from 'vitest'
import { landMaskFor } from '../src/globe/landMask'

/**
 * The invariant that protects the reconstructions: the illustrative ocean world
 * may only ever replace the modern daymap's land. A baked keyframe or the
 * asset-failure surface must always keep their own picture (uLand = 1).
 */
describe('land mask (V2.0a ocean world)', () => {
  it('masks the land only for an uncovered age on the modern daymap', () => {
    expect(landMaskFor({ oceanWorld: true, keyframeShown: false, noData: false })).toBe(0)
  })

  it('never masks a baked keyframe', () => {
    expect(landMaskFor({ oceanWorld: true, keyframeShown: true, noData: false })).toBe(1)
  })

  it('never masks the asset-failure surface', () => {
    expect(landMaskFor({ oceanWorld: true, keyframeShown: false, noData: true })).toBe(1)
  })

  it('never masks when the ocean world is off (setting off, or a covered age)', () => {
    expect(landMaskFor({ oceanWorld: false, keyframeShown: false, noData: false })).toBe(1)
    expect(landMaskFor({ oceanWorld: false, keyframeShown: true, noData: false })).toBe(1)
    expect(landMaskFor({ oceanWorld: false, keyframeShown: false, noData: true })).toBe(1)
  })

  it('a keyframe that fails to load falls back to the failure surface, not the ocean world', () => {
    // The failure path sets noData before it re-runs the mask decision.
    expect(landMaskFor({ oceanWorld: true, keyframeShown: true, noData: true })).toBe(1)
    expect(landMaskFor({ oceanWorld: true, keyframeShown: false, noData: true })).toBe(1)
  })
})
