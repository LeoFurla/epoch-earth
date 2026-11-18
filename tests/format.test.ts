import { describe, expect, it } from 'vitest'
import { formatAge, formatMagnitude, THRESHOLDS } from '../src/time/format'

const Y = 2026 // fixed present year for deterministic tests

describe('readout formatting (one format per range)', () => {
  it('Ga for ≥ 1 Ga', () => {
    expect(formatAge(4540, Y)).toBe('4.5 Ga')
    expect(formatAge(3800, Y)).toBe('3.8 Ga')
    expect(formatAge(1000, Y)).toBe('1 Ga')
    expect(formatAge(1500, Y)).toBe('1.5 Ga')
  })

  it('Ma for 1 Ma – 1 Ga', () => {
    expect(formatAge(66, Y)).toBe('66 Ma')
    expect(formatAge(1, Y)).toBe('1 Ma')
    expect(formatAge(999.9, Y)).toBe('999.9 Ma')
  })

  it('ka for 10 ka – 1 Ma', () => {
    expect(formatAge(0.5, Y)).toBe('500 ka')
    expect(formatAge(0.12, Y)).toBe('120 ka')
    expect(formatAge(0.0129, Y)).toBe('12.9 ka')
    expect(formatAge(0.01, Y)).toBe('10 ka')
  })

  it('years BP for 1000 yr – 10 ka', () => {
    expect(formatAge(0.0025, Y)).toBe('2500 yrs BP')
    expect(formatAge(THRESHOLDS.YR_BP, Y)).toBe('1000 yrs BP')
  })

  it('CE for < 1000 yr', () => {
    expect(formatAge(0.00096, Y)).toBe('1066 CE')
    expect(formatAge(0.000679, Y)).toBe('1347 CE')
    expect(formatAge(0, Y)).toBe('2026 CE')
  })

  it('BCE branch (pinned with an old presentYear)', () => {
    // 999 yrs before 100 CE → year −899 → "900 BCE"
    expect(formatAge(999 / 1e6, 100)).toBe('900 BCE')
  })

  it('thresholds are constants in ascending order', () => {
    expect(THRESHOLDS.GA_MA).toBeGreaterThan(THRESHOLDS.MA)
    expect(THRESHOLDS.MA).toBeGreaterThan(THRESHOLDS.KA)
    expect(THRESHOLDS.KA).toBeGreaterThan(THRESHOLDS.YR_BP)
  })
})

describe('magnitude formatting (± values, no reference point)', () => {
  it('uses one magnitude unit per range', () => {
    expect(formatMagnitude(3800)).toBe('3.8 Ga')
    expect(formatMagnitude(66)).toBe('66 Ma')
    expect(formatMagnitude(0.5)).toBe('500 ka')
    expect(formatMagnitude(0.012)).toBe('12 ka')
    expect(formatMagnitude(0.0025)).toBe('2500 yrs')
    expect(formatMagnitude(THRESHOLDS.YR_BP)).toBe('1000 yrs')
    expect(formatMagnitude(1 / 1e6)).toBe('1 yrs')
  })
})
