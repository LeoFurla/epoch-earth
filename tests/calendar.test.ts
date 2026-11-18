/**
 * Calendar-day validation helper used by POST /api/events (M5 fix:
 * impossible dates like Feb 30 were accepted).
 */
import { describe, expect, it } from 'vitest'
import { daysInMonth } from '../server/app.ts'

describe('daysInMonth (proleptic Gregorian)', () => {
  it('returns the standard month lengths', () => {
    expect(daysInMonth(1, 2026)).toBe(31)
    expect(daysInMonth(4, 2026)).toBe(30)
    expect(daysInMonth(6, 2026)).toBe(30)
    expect(daysInMonth(12, 2026)).toBe(31)
  })

  it('applies leap-year rules to February', () => {
    expect(daysInMonth(2, 2024)).toBe(29) // divisible by 4
    expect(daysInMonth(2, 2023)).toBe(28)
    expect(daysInMonth(2, 2000)).toBe(29) // century year divisible by 400
    expect(daysInMonth(2, 1900)).toBe(28) // century year not divisible by 400
    expect(daysInMonth(2, 1066)).toBe(28)
  })

  it('ignores the sign of the year (CE/BCE share the absolute value)', () => {
    expect(daysInMonth(2, -2024)).toBe(29)
    expect(daysInMonth(2, -1900)).toBe(28)
  })
})
