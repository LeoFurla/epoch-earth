/**
 * Era visuals (concept M2): one set of shader weights as a pure function
 * of age (Ma). All weights are smoothstep crossfades, never hard swaps —
 * during autoplay (and scrubbing) `ma` changes continuously, so the
 * uniforms glide between era states.
 *
 * - lava:  Hadean emissive lava surface, faded out as the crust cools
 *          and the oceans condense (4031 → 3800 Ma).
 * - ice:   Snowball-style white-out over the major glaciations
 *          (Huronian, Sturtian, Marinoan) plus a lighter Quaternary
 *          ice-age tint.
 * - atmo:  0 = pre-Great-Oxidation hazy atmosphere, 1 = modern blue;
 *          oxygen accumulates ~2450–2250 Ma.
 * - ocean: 0 = anoxic, dissolved-iron-rich (euxinic) sea, 1 = modern blue sea.
 *          Palette values only — the app has no palaeoceanographic model. Used
 *          by V2.0a when an age has no reconstruction: the globe then shows an
 *          illustrative ocean surface instead of a map.
 * - clouds: procedural cloud coverage, gated on the GOE (no life-driven
 *          clouds in the pre-GOE haze); fades in ~2400–2100 Ma.
 *          Night city lights stay in v2.
 */

/** Hermite smoothstep on [a, b]: 0 at a, 1 at b, clamped outside. */
export const smoothstep = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

export interface EraState {
  /** 0..1 — Hadean lava emissive surface */
  lava: number
  /** 0..1 — ice coverage (Snowball white-out) */
  ice: number
  /** 0..1 — atmosphere blend: 0 = pre-GOE haze, 1 = modern blue */
  atmo: number
  /** 0..1 — sea palette blend: 0 = anoxic euxinic sea, 1 = modern blue sea */
  ocean: number
  /** 0..1 — procedural cloud coverage (era-gated on the GOE) */
  clouds: number
}

/** Hadean lava fades out across these bounds (older → younger). */
const LAVA_FADE_OLDER = 4031
const LAVA_FADE_YOUNGER = 3800

/** GOE: 0 above 2450 Ma, 1 below 2250 Ma. */
const GOE_FADE_OLDER = 2450
const GOE_FADE_YOUNGER = 2250

/**
 * Sea palette ramp: anoxic before the Great Oxidation, modern blue after it.
 * A deliberately wider ramp than the atmosphere's — the sea and the air are not
 * the same curve, and neither is a switch. 0 above 2400 Ma, 1 below 2050 Ma.
 */
const OCEAN_FADE_OLDER = 2400
const OCEAN_FADE_YOUNGER = 2050

/** Clouds: 0 above 2400 Ma, 1 below 2100 Ma. */
const CLOUDS_FADE_OLDER = 2400
const CLOUDS_FADE_YOUNGER = 2100

interface Glaciation {
  fromMa: number // older bound
  toMa: number // younger bound
  weight: number // coverage at full strength
  rampMa: number // crossfade width in Ma at each end
}

const GLACIATIONS: Glaciation[] = [
  { fromMa: 2400, toMa: 2050, weight: 1, rampMa: 60 }, // Huronian
  { fromMa: 717, toMa: 660, weight: 1, rampMa: 15 }, // Sturtian
  { fromMa: 650, toMa: 635, weight: 1, rampMa: 5 }, // Marinoan
  { fromMa: 2.58, toMa: 0, weight: 0.45, rampMa: 2 } // Quaternary ice ages (lighter)
]

/** Pre-GOE hazy atmosphere (sRGB) — muted sulfur haze. */
export const ATMO_PRE_GOE = [0.6, 0.58, 0.32] as const
/** Modern blue atmosphere (sRGB). */
export const ATMO_MODERN = [0.3, 0.64, 1.0] as const
/**
 * Anoxic, dissolved-iron-rich (euxinic) sea — green-grey. Illustrative: the
 * euxinic Proterozoic ocean is the visual claim stated in the concept's
 * deep-time coverage doc; the exact hue is a palette choice, not data.
 *
 * Convention (same as ATMO_* below): these are scene-light triplets handed
 * straight to THREE.Color.setRGB, i.e. three.js working/linear space, then
 * converted for output by `colorspace_fragment`. They are graded by eye on the
 * rendered globe, not converted from a source image's sRGB — relabelling them
 * "sRGB" (as the older constants do) invites a colour-management change that
 * would silently re-grade the whole planet.
 */
export const OCEAN_ANOXIC = [0.07, 0.14, 0.13] as const
/** Modern blue sea — a deep-ocean tone, not the daymap's coastal blue. */
export const OCEAN_MODERN = [0.045, 0.1, 0.21] as const
/** Fresnel rim strength multiplier. */
export const ATMO_STRENGTH = 0.6

export function eraState(ma: number): EraState {
  const lava = smoothstep(LAVA_FADE_YOUNGER, LAVA_FADE_OLDER, ma)
  const atmo = 1 - smoothstep(GOE_FADE_YOUNGER, GOE_FADE_OLDER, ma)
  const ocean = 1 - smoothstep(OCEAN_FADE_YOUNGER, OCEAN_FADE_OLDER, ma)
  const clouds = 1 - smoothstep(CLOUDS_FADE_YOUNGER, CLOUDS_FADE_OLDER, ma)

  let ice = 0
  for (const g of GLACIATIONS) {
    // Ramps at each end: fade in crossing the younger bound (toMa),
    // fade out crossing the older bound (fromMa).
    const enter = smoothstep(g.toMa, g.toMa + g.rampMa, ma)
    const stay = 1 - smoothstep(g.fromMa - g.rampMa, g.fromMa, ma)
    ice += g.weight * enter * stay
  }
  ice = Math.min(1, ice)

  return { lava, ice, atmo, ocean, clouds }
}

/** Blend the sea palette (0 = anoxic euxinic → 1 = modern blue), sRGB. */
export function oceanColor(ocean: number): readonly [number, number, number] {
  return [
    OCEAN_ANOXIC[0] + (OCEAN_MODERN[0] - OCEAN_ANOXIC[0]) * ocean,
    OCEAN_ANOXIC[1] + (OCEAN_MODERN[1] - OCEAN_ANOXIC[1]) * ocean,
    OCEAN_ANOXIC[2] + (OCEAN_MODERN[2] - OCEAN_ANOXIC[2]) * ocean
  ]
}

/** Blend the two atmosphere colors by the atmo weight (sRGB). */
export function atmoColor(atmo: number): readonly [number, number, number] {
  return [
    ATMO_PRE_GOE[0] + (ATMO_MODERN[0] - ATMO_PRE_GOE[0]) * atmo,
    ATMO_PRE_GOE[1] + (ATMO_MODERN[1] - ATMO_PRE_GOE[1]) * atmo,
    ATMO_PRE_GOE[2] + (ATMO_MODERN[2] - ATMO_PRE_GOE[2]) * atmo
  ]
}
