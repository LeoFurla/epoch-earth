import { describe, expect, it } from 'vitest'
import { stepSizeMa, stepSlider } from '../src/time/step'
import { maFromSlider, sliderFromMa, K_DEFAULT } from '../src/time/mapping'

const K = K_DEFAULT

describe('unit-aware arrow-key stepping', () => {
  it('picks the step size from the current readout range', () => {
    expect(stepSizeMa(0.005)).toBe(100 / 1e6) // 5 ka → ±100 yr
    expect(stepSizeMa(0.5)).toBe(10_000 / 1e6) // 500 ka → ±10 ka
    expect(stepSizeMa(0.012)).toBe(10_000 / 1e6) // 12 ka → ±10 ka
    expect(stepSizeMa(66)).toBe(1) // ≥ 1 Ma → ±1 Ma
    expect(stepSizeMa(4540)).toBe(1)
    expect(stepSizeMa(0.0005)).toBe(1 / 1e6) // < 1000 yr → ±1 yr
  })

  it('steps toward the past and toward today', () => {
    const s = sliderFromMa(66, K)
    const older = stepSlider(s, K, -1, false)
    const younger = stepSlider(s, K, 1, false)
    expect(maFromSlider(older, K)).toBeCloseTo(67, 6) // 66 Ma → 67 Ma
    expect(maFromSlider(younger, K)).toBeCloseTo(65, 6) // 66 Ma → 65 Ma
  })

  it('Shift multiplies the step by 10', () => {
    const s = sliderFromMa(66, K)
    const older = stepSlider(s, K, -1, true)
    expect(maFromSlider(older, K)).toBeCloseTo(76, 6) // 66 Ma → 76 Ma
  })

  it('steps 1 year at a time in the recent range', () => {
    const s = sliderFromMa(0.00096, K) // 1066 CE
    const younger = stepSlider(s, K, 1, false)
    expect(maFromSlider(younger, K) * 1e6).toBeCloseTo(959, 3)
  })

  it('clamps at both ends', () => {
    expect(stepSlider(1, K, 1, false)).toBe(1)
    expect(stepSlider(0, K, -1, true)).toBe(0)
  })
})
