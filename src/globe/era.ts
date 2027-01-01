/**
 * Era visuals (concept M2, extended by V2.0b): one set of shader weights as a
 * pure function of age (Ma). All weights are smoothstep crossfades, never hard
 * swaps - during autoplay (and scrubbing) `ma` changes continuously, so the
 * uniforms glide between era states.
 *
 * V2.0b: the era-look bands are keyed on the bundled ICS divisions
 * (src/data/divisions.ts) instead of ad-hoc magic numbers, so the palette
 * follows the timescale. Every palette value is illustrative (concept §3): the
 * app has no palaeoceanographic or palaeoclimatic model, and the HUD keeps
 * saying so.
 *
 * - lava:  Hadean emissive lava surface, faded out as the crust cools
 *          (4031 → 3800 Ma).
 * - steam: Hadean steam atmosphere while the oceans condense. Rises as the
 *          lava fades, gone by the Neoarchean base. Feeds the haze veil.
 * - ice:   glaciation coverage (Huronian, Sturtian, Marinoan, Quaternary).
 *          V2.0b shapes it by latitude in the shader, not a flat white-out.
 * - atmo:  0 = pre-Great-Oxidation hazy atmosphere, 1 = modern blue;
 *          oxygen accumulates ~2450–2250 Ma.
 * - ocean: 0 = anoxic, dissolved-iron-rich (euxinic) sea, 1 = modern blue sea.
 *          Palette values only - the app has no palaeoceanographic model. Used
 *          by V2.0a for the illustrative ocean world at uncovered ages, and by
 *          V2.0b as the era sea tint over the daymap.
 * - landTint/landGreen: V2.0b era land tint over the daymap - barren rock
 *          before the land plants, greening through the Devonian/Carboniferous.
 *          Applied only while the daymap is the surface authority.
 * - sun:   0 = faint young Sun, 1 = modern. Drives intensity and colour.
 * - clouds: procedural cloud coverage, gated on the GOE (no life-driven
 *          clouds in the pre-GOE haze); fades in ~2400–2100 Ma.
 *          Night city lights stay in v2.
 */

import { EPOCHS, ERAS, EONS, PERIODS } from '../data/divisions'

/** Hermite smoothstep on [a, b]: 0 at a, 1 at b, clamped outside. */
export const smoothstep = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/** The age a named division begins at (its older bound). */
function boundaryOf(list: readonly { name: string; fromMa: number }[], name: string): number {
  const div = list.find((d) => d.name === name)
  if (div === undefined) throw new Error(`era palette: division not found: ${name}`)
  return div.fromMa
}

// Era-look bands keyed on the bundled ICS timescale (V2.0b): the palette
// follows the chart, not a list of magic numbers.
const MESO_ARCHEAN_MA = boundaryOf(ERAS, 'Mesoarchean') // 3200 - faint-Sun plateau
const NEO_ARCHEAN_MA = boundaryOf(ERAS, 'Neoarchean') // 2800 - steam gone by here
const PHANEROZOIC_MA = boundaryOf(EONS, 'Phanerozoic') // 538.8 - modern Sun output
const PLANTS_MA = boundaryOf(EPOCHS, 'Middle Ordovician') // 470 - land-plant fossils
const CARBON_IFEROUS_MA = boundaryOf(PERIODS, 'Carboniferous') // 358.9 - coal forests
const PERMIAN_MA = boundaryOf(PERIODS, 'Permian') // 298.9 - tint back to the daymap

export interface EraState {
  /** 0..1 - Hadean lava emissive surface */
  lava: number
  /** 0..1 - Hadean steam atmosphere (ocean-condensation phase) */
  steam: number
  /** 0..1 - ice coverage (glaciation weight; latitude-shaped in the shader) */
  ice: number
  /** 0..1 - atmosphere blend: 0 = pre-GOE haze, 1 = modern blue */
  atmo: number
  /** 0..1 - sea palette blend: 0 = anoxic euxinic sea, 1 = modern blue sea */
  ocean: number
  /** 0..1 - era land tint over the daymap (1 = full tint, 0 = daymap as-is) */
  landTint: number
  /** 0..1 - land-tint colour progress: 0 = barren rock, 1 = early vegetation */
  landGreen: number
  /** 0..1 - Sun: 0 = faint young Sun, 1 = modern */
  sun: number
  /** 0..1 - procedural cloud coverage (era-gated on the GOE) */
  clouds: number
}

/** Hadean lava fades out across these bounds (older → younger). */
const LAVA_FADE_OLDER = 4031
const LAVA_FADE_YOUNGER = 3800

/**
 * Steam atmosphere (V2.0b): rises as the lava fades, then falls between the
 * Neoarchean and Mesoarchean bases - both derived from the bundled timescale,
 * so a chart edit moves this band with it.
 */
const STEAM_FADE_OLDER = MESO_ARCHEAN_MA // 3200 - Mesoarchean base
const STEAM_FADE_YOUNGER = NEO_ARCHEAN_MA // 2800 - Neoarchean base

/** GOE: 0 above 2450 Ma, 1 below 2250 Ma. */
const GOE_FADE_OLDER = 2450
const GOE_FADE_YOUNGER = 2250

/**
 * Sea palette ramp: anoxic before the Great Oxidation, modern blue after it.
 * A deliberately wider ramp than the atmosphere's - the sea and the air are not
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

/** Pre-GOE hazy atmosphere (sRGB) - muted sulfur haze. */
export const ATMO_PRE_GOE = [0.6, 0.58, 0.32] as const
/** Modern blue atmosphere (sRGB). */
export const ATMO_MODERN = [0.3, 0.64, 1.0] as const
/**
 * Anoxic, dissolved-iron-rich (euxinic) sea - green-grey. Illustrative: the
 * euxinic Proterozoic ocean is the visual claim stated in the concept's
 * deep-time coverage doc; the exact hue is a palette choice, not data.
 *
 * Convention (same as the V2.0b palettes below): these are scene-light
 * triplets handed straight to THREE.Color.setRGB, i.e. three.js working/linear
 * space, then converted for output by `colorspace_fragment`. They are graded
 * by eye on the rendered globe, not converted from a source image's sRGB -
 * relabelling them "sRGB" invites a colour-management change that would
 * silently re-grade the whole planet.
 */
export const OCEAN_ANOXIC = [0.07, 0.14, 0.13] as const
/** Modern blue sea - a deep-ocean tone, not the daymap's coastal blue. */
export const OCEAN_MODERN = [0.045, 0.1, 0.21] as const
/** Fresnel rim strength multiplier. */
export const ATMO_STRENGTH = 0.6

/** Barren pre-plant land (V2.0b): oxidised rock, reddish-brown. Illustrative. */
export const LAND_BARREN = [0.3, 0.24, 0.19] as const
/** Early vegetation (V2.0b): muted green. Illustrative. */
export const LAND_GREEN = [0.15, 0.25, 0.12] as const
/** Faint young Sun (V2.0b): cooler and warmer than today. Illustrative. */
export const SUN_YOUNG = [1.0, 0.86, 0.7] as const
/** Modern Sun. */
export const SUN_MODERN = [1.0, 1.0, 1.0] as const
/** Surface-light intensity at the faintest Sun (V2.0b). Illustrative. */
export const SUN_MIN_INTENSITY = 0.72
/** Hadean steam atmosphere (V2.0b): white-grey veil. Illustrative. */
export const STEAM_WHITE = [0.78, 0.79, 0.81] as const

export function eraState(ma: number): EraState {
  const lava = smoothstep(LAVA_FADE_YOUNGER, LAVA_FADE_OLDER, ma)
  // Steam rises as the lava fades (the crust forms, the oceans condense) and
  // is gone between the Neoarchean and Mesoarchean bases.
  const steam = (1 - lava) * smoothstep(STEAM_FADE_YOUNGER, STEAM_FADE_OLDER, ma)
  const atmo = 1 - smoothstep(GOE_FADE_YOUNGER, GOE_FADE_OLDER, ma)
  const ocean = 1 - smoothstep(OCEAN_FADE_YOUNGER, OCEAN_FADE_OLDER, ma)
  const clouds = 1 - smoothstep(CLOUDS_FADE_YOUNGER, CLOUDS_FADE_OLDER, ma)
  // Faint young Sun: 0 on the Archean plateau, 1 from the Phanerozoic base.
  const sun = 1 - smoothstep(PHANEROZOIC_MA, MESO_ARCHEAN_MA, ma)
  // Land tint: full through the pre-vegetation globe, handed back to the
  // daymap between the Permian and Carboniferous bases.
  const landTint = smoothstep(PERMIAN_MA, CARBON_IFEROUS_MA, ma)
  // Tint colour: barren above the land-plant boundary, green by the
  // Carboniferous base.
  const landGreen = 1 - smoothstep(CARBON_IFEROUS_MA, PLANTS_MA, ma)

  let ice = 0
  for (const g of GLACIATIONS) {
    // Ramps at each end: fade in crossing the younger bound (toMa),
    // fade out crossing the older bound (fromMa).
    const enter = smoothstep(g.toMa, g.toMa + g.rampMa, ma)
    const stay = 1 - smoothstep(g.fromMa - g.rampMa, g.fromMa, ma)
    ice += g.weight * enter * stay
  }
  ice = Math.min(1, ice)

  return { lava, steam, ice, atmo, ocean, landTint, landGreen, sun, clouds }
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

/** Blend the land tint (0 = barren rock → 1 = early vegetation). */
export function landTintColor(green: number): readonly [number, number, number] {
  return [
    LAND_BARREN[0] + (LAND_GREEN[0] - LAND_BARREN[0]) * green,
    LAND_BARREN[1] + (LAND_GREEN[1] - LAND_BARREN[1]) * green,
    LAND_BARREN[2] + (LAND_GREEN[2] - LAND_BARREN[2]) * green
  ]
}

/** Blend the Sun colour (0 = faint young Sun → 1 = modern white). */
export function sunColor(sun: number): readonly [number, number, number] {
  return [
    SUN_YOUNG[0] + (SUN_MODERN[0] - SUN_YOUNG[0]) * sun,
    SUN_YOUNG[1] + (SUN_MODERN[1] - SUN_YOUNG[1]) * sun,
    SUN_YOUNG[2] + (SUN_MODERN[2] - SUN_YOUNG[2]) * sun
  ]
}

/**
 * Haze-veil colour (V2.0b): steam-white where the steam atmosphere dominates,
 * sulfur haze otherwise. `haze` is the combined veil weight (max of the
 * pre-GOE haze and the steam weight), so the ratio stays within [0, 1].
 */
export function hazeTint(steam: number, haze: number): readonly [number, number, number] {
  const t = haze > 0 ? Math.min(1, steam / haze) : 0
  return [
    ATMO_PRE_GOE[0] + (STEAM_WHITE[0] - ATMO_PRE_GOE[0]) * t,
    ATMO_PRE_GOE[1] + (STEAM_WHITE[1] - ATMO_PRE_GOE[1]) * t,
    ATMO_PRE_GOE[2] + (STEAM_WHITE[2] - ATMO_PRE_GOE[2]) * t
  ]
}
