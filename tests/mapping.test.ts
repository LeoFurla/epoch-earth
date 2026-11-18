import { describe, expect, it } from 'vitest'
import { T0_MA, maFromSlider, sliderFromMa, K_DEFAULT, K_PRESETS } from '../src/time/mapping'

describe('power-law slider mapping', () => {
  it('defaults to k = 3 with presets 3/4/5 (M6 setting)', () => {
    expect(K_DEFAULT).toBe(3)
    expect([...K_PRESETS]).toEqual([3, 4, 5])
  })

  it('maps the endpoints', () => {
    expect(maFromSlider(0, K_DEFAULT)).toBeCloseTo(T0_MA, 6)
    expect(maFromSlider(1, K_DEFAULT)).toBeCloseTo(0, 9)
    expect(sliderFromMa(T0_MA, K_DEFAULT)).toBeCloseTo(0, 9)
    expect(sliderFromMa(0, K_DEFAULT)).toBeCloseTo(1, 9)
  })

  it('round-trips forward/inverse for every preset', () => {
    for (const k of K_PRESETS) {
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
    for (const k of K_PRESETS) {
      let prev = Infinity
      for (let s = 0; s <= 1; s += 0.001) {
        const ma = maFromSlider(s, k)
        expect(ma).toBeLessThanOrEqual(prev + 1e-12)
        prev = ma
      }
    }
  })

  it('keeps the expected anchor values at k = 3', () => {
    expect(maFromSlider(0.25, 3)).toBeCloseTo(1915, -1) // ~1915 Ma
    expect(maFromSlider(0.756, 3)).toBeCloseTo(66, 0) // ~66 Ma (last 66 Ma ≈ 24% of track)
    expect(maFromSlider(0.99, 3)).toBeCloseTo(0.00454, 6) // ≈ 4.5 ka
  })

  it('higher k gives more track to recent time', () => {
    // share of the track spanned by the last 10 ka per preset
    const spans = K_PRESETS.map((k) => 1 - sliderFromMa(0.01, k))
    expect(spans[0]).toBeCloseTo(0.013, 2) // k = 3 ≈ 1.3%
    expect(spans[1]).toBeCloseTo(0.039, 2) // k = 4 ≈ 3.9%
    expect(spans[2]).toBeCloseTo(0.074, 2) // k = 5 ≈ 7.4%
    expect(spans[0]).toBeLessThan(spans[1])
    expect(spans[1]).toBeLessThan(spans[2])
  })
})
