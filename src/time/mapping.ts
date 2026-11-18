/**
 * Deep-time representation: everything is a float mega-year before present (Ma).
 * Never use JS Date/ms for deep time (Number ms is only exact to ±285 kyr).
 *
 * Slider scale (concept §7.1): position s ∈ [0,1] (0 = 4540 Ma, 1 = today)
 * maps to age by a power law:  Ma(s) = T0 · (1 − s)^k
 *
 * k is a user setting (M6): presets 3/4/5, default 4, persisted in
 * localStorage (src/state/kSetting.ts).
 */

export const T0_MA = 4540
export const K_PRESETS = [3, 4, 5] as const
export type ScaleK = (typeof K_PRESETS)[number]
export const K_DEFAULT: ScaleK = 4

export const clamp01 = (x: number): number => Math.min(1, Math.max(0, x))

/** Forward: slider position → age in Ma (monotonically decreasing in s). */
export function maFromSlider(s: number, k: number): number {
  return T0_MA * Math.pow(1 - clamp01(s), k)
}

/** Inverse: age in Ma → slider position. */
export function sliderFromMa(ma: number, k: number): number {
  const ratio = Math.min(1, Math.max(0, ma / T0_MA))
  return 1 - Math.pow(ratio, 1 / k)
}
