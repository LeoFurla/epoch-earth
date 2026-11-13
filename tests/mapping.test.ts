import { describe, expect, it } from 'vitest'
import { T0_MA, maFromSlider, sliderFromMa, K_DEFAULT, K_ALTERNATIVE } from '../src/time/mapping'

describe('power-law slider mapping', () => {
  it('maps the endpoints', () => {
    expect(maFromSlider(0, K_DEFAULT)).toBeCloseTo(T0_MA, 6)
    expect(maFromSlider(1, K_DEFAULT)).toBeCloseTo(0, 9)
    expect(sliderFromMa(T0_MA, K_DEFAULT)).toBeCloseTo(0, 9)
    expect(sliderFromMa(0, K_DEFAULT)).toBeCloseTo(1, 9)
  })

  it('round-trips forward/inverse for both k values', () => {
    for (const k of [K_DEFAULT, K_ALTERNATIVE]) {
      for (const s of [0, 0.05, 0.25, 0.5, 0.75, 0.9, 0.99, 0.999, 1]) {
        const ma = maFromSlider(s, k)
        expect(sliderFromMa(ma, k)).toBeCloseTo(s, 9)
      }
      for (const ma of [0, 4.5, 45, 450, 2000, 4540]) {
        expect(maFromSlider(sliderFromMa(ma, k), k)).toBeCloseTo(ma, 6)
      }
    }
  })

  it('is monotonic: larger s is always younger', () => {
    for (const k of [K_DEFAULT, K_ALTERNATIVE]) {
      let prev = Infinity
      for (let s = 0; s <= 1; s += 0.001) {
        const ma = maFromSlider(s, k)
        expect(ma).toBeLessThanOrEqual(prev + 1e-12)
        prev = ma
      }
    }
  })

  it('gives the expected anchor values at k = 3 (concept table)', () => {
    expect(maFromSlider(0.25, K_DEFAULT)).toBeCloseTo(1915, -1) // ~1915 Ma
    expect(maFromSlider(0.756, K_DEFAULT)).toBeCloseTo(66, 0) // ~66 Ma (last 66 Ma ≈ 24% of track)
    expect(maFromSlider(0.99, K_DEFAULT)).toBeCloseTo(0.00454, 6) // ≈ 4.5 ka
  })

  it('k = 4 gives more track to recent time than k = 3', () => {
    // last 10 ka ≈ 3.9% of the track at k = 4 vs ≈ 1.3% at k = 3
    const spanK3 = 1 - sliderFromMa(0.01, K_DEFAULT)
    const spanK4 = 1 - sliderFromMa(0.01, K_ALTERNATIVE)
    expect(spanK3).toBeCloseTo(0.013, 2)
    expect(spanK4).toBeCloseTo(0.039, 2)
    expect(spanK4).toBeGreaterThan(spanK3)
  })
})
