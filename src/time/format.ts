/**
 * Readout formatting (concept §7.1, decided #16): exactly one format per
 * range, thresholds are constants covered by unit tests.
 *
 * | Range        | Format    | Example        |
 * |--------------|-----------|----------------|
 * | ≥ 1 Ga       | Ga        | "3.8 Ga"       |
 * | 1 Ma – 1 Ga  | Ma        | "66 Ma"        |
 * | 10 ka – 1 Ma | ka        | "120 ka"       |
 * | 1000 yr–10 ka| years BP  | "2500 yrs BP"  |
 * | < 1000 yr    | CE/BCE    | "1066 CE"      |
 */

export const THRESHOLDS = {
  GA_MA: 1000, // ≥ 1 Ga → Ga
  MA: 1, // ≥ 1 Ma → Ma
  KA: 0.01, // ≥ 10 ka → ka
  YR_BP: 0.001 // ≥ 1000 yr → years BP; below this → CE/BCE
} as const

const trim = (n: number): string =>
  Number.isInteger(n) ? String(n) : String(Math.round(n * 10) / 10)

/**
 * Format an age in Ma for display.
 * @param ma age before present (float, 0 = now)
 * @param presentYear calendar year of "now" (injectable for tests)
 */
export function formatAge(ma: number, presentYear = new Date().getFullYear()): string {
  if (ma >= THRESHOLDS.GA_MA) {
    return `${trim(ma / 1000)} Ga`
  }
  if (ma >= THRESHOLDS.MA) {
    return `${trim(ma)} Ma`
  }
  if (ma >= THRESHOLDS.KA) {
    const ka = ma * 1000
    return `${trim(ka)} ka`
  }
  if (ma >= THRESHOLDS.YR_BP) {
    return `${Math.round(ma * 1e6)} yrs BP`
  }
  const years = Math.round(ma * 1e6)
  const year = presentYear - years
  return year > 0 ? `${year} CE` : `${1 - year} BCE`
}

/**
 * Format an age *magnitude* (a ± value, no reference point): "3.8 Ga",
 * "66 Ma", "500 ka", "2500 yrs". Used for the event detail view's
 * uncertainty (M6).
 */
export function formatMagnitude(ma: number): string {
  if (ma >= THRESHOLDS.GA_MA) return `${trim(ma / 1000)} Ga`
  if (ma >= THRESHOLDS.MA) return `${trim(ma)} Ma`
  if (ma >= THRESHOLDS.KA) return `${trim(ma * 1000)} ka`
  return `${Math.round(ma * 1e6)} yrs`
}
