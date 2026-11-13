import { describe, expect, it } from 'vitest'
import { ageToMa, ageUncertaintyMa } from '../src/time/age'

const NOW = 2026

describe('ageToMa — number + unit → Ma before present (§7.4)', () => {
  it('Ga, Ma, ka, yrs BP scale correctly', () => {
    expect(ageToMa(3.2, 'Ga', 'CE', NOW)).toBeCloseTo(3200, 9)
    expect(ageToMa(66, 'Ma', 'CE', NOW)).toBeCloseTo(66, 9)
    expect(ageToMa(120, 'ka', 'CE', NOW)).toBeCloseTo(0.12, 9)
    expect(ageToMa(2500, 'yrs BP', 'CE', NOW)).toBeCloseTo(0.0025, 9)
  })

  it('CE years: (presentYear − y)/1e6', () => {
    expect(ageToMa(1066, 'CE-BCE', 'CE', NOW)).toBeCloseTo(0.00096, 9)
    expect(ageToMa(2026, 'CE-BCE', 'CE', NOW)).toBe(0)
  })

  it('BCE years: (presentYear + y)/1e6', () => {
    expect(ageToMa(500, 'CE-BCE', 'BCE', NOW)).toBeCloseTo(0.002526, 9)
    expect(ageToMa(5500, 'CE-BCE', 'BCE', NOW)).toBeCloseTo(0.007526, 9)
  })

  it('CE dates in the future come out negative (callers reject)', () => {
    expect(ageToMa(2027, 'CE-BCE', 'CE', NOW)).toBeLessThan(0)
  })
})

describe('ageUncertaintyMa — derived from what was typed (§7.4)', () => {
  it('half the resolution of the decimal places', () => {
    expect(ageUncertaintyMa(3.2, 'Ga')).toBeCloseTo(50, 9) // "3.2 Ga" ≈ ±50 Ma
    expect(ageUncertaintyMa(66, 'Ma')).toBeCloseTo(0.5, 9)
    expect(ageUncertaintyMa(120, 'ka')).toBeCloseTo(0.0005, 12) // whole ka → ±0.5 ka
    expect(ageUncertaintyMa(2500, 'yrs BP')).toBeCloseTo(0.5e-6, 15)
  })

  it('respects extra decimal places', () => {
    expect(ageUncertaintyMa(3.21, 'Ga')).toBeCloseTo(5, 9)
    expect(ageUncertaintyMa(0.5, 'Ma')).toBeCloseTo(0.05, 9)
  })

  it('CE-BCE: day < month < year', () => {
    const day = ageUncertaintyMa(1066, 'CE-BCE', 5, 5)
    const month = ageUncertaintyMa(1066, 'CE-BCE', 5)
    const year = ageUncertaintyMa(1066, 'CE-BCE')
    expect(day).toBeCloseTo(0.5 / 365.25 / 1e6, 12)
    expect(month).toBeCloseTo(0.5 / 12 / 1e6, 12)
    expect(year).toBeCloseTo(0.5e-6, 12)
    expect(day).toBeLessThan(month)
    expect(month).toBeLessThan(year)
  })
})
