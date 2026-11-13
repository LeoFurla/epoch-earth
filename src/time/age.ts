/**
 * Submission age math (concept §7.4, decision #17): the form takes a number +
 * unit selector (Ga / Ma / ka / yrs BP / CE-BCE, month/day only for CE-BCE).
 * Ages are stored as float Ma before present; conversion happens here.
 */

export const AGE_UNITS = ['Ga', 'Ma', 'ka', 'yrs BP', 'CE-BCE'] as const
export type AgeUnit = (typeof AGE_UNITS)[number]
export type CalendarEra = 'CE' | 'BCE'

/** Span of one whole unit in Ma. */
const UNIT_SPAN_MA: Record<Exclude<AgeUnit, 'CE-BCE'>, number> = {
  Ga: 1000,
  Ma: 1,
  ka: 0.001,
  'yrs BP': 1e-6
}

/**
 * Convert a typed number + unit to Ma before present.
 * CE year y → (presentYear − y)/1e6; BCE year y → (presentYear + y)/1e6
 * (positive number + era, no ambiguous year 0). Returns a negative value for
 * CE dates in the future — callers must reject it.
 */
export function ageToMa(value: number, unit: AgeUnit, era: CalendarEra = 'CE', presentYear: number = new Date().getFullYear()): number {
  if (unit === 'CE-BCE') {
    const yearsAgo = era === 'CE' ? presentYear - value : presentYear + value
    return yearsAgo / 1e6
  }
  return value * UNIT_SPAN_MA[unit]
}

/**
 * Uncertainty derived from what was typed — half the resolution of the
 * coarsest component: decimal places × unit for Ga/Ma/ka/yrs BP
 * (e.g. "3.2 Ga" ≈ ±50 Ma), day/month/year for CE-BCE.
 */
export function ageUncertaintyMa(value: number, unit: AgeUnit, month?: number, day?: number): number {
  if (unit === 'CE-BCE') {
    if (day !== undefined) return 0.5 / 365.25 / 1e6 // half a day
    if (month !== undefined) return 0.5 / 12 / 1e6 // half a month
    return 0.5 / 1e6 // half a year
  }
  const span = UNIT_SPAN_MA[unit]
  const decimals = decimalPlaces(value)
  return Math.pow(10, -decimals) * span / 2
}

function decimalPlaces(value: number): number {
  const s = value.toString()
  const dot = s.indexOf('.')
  if (dot === -1) return 0
  // avoid scientific-notation surprises for tiny values
  if (s.includes('e')) return 0
  return s.length - dot - 1
}
