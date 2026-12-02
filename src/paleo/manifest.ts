/**
 * Paleo asset manifest (M8d, concept §7.5).
 *
 * The manifest is what the app is allowed to claim: an age only gets a
 * reconstruction if a manifest entry covers it, and every entry carries its own
 * source, citation, license, resolution, confidence and limitations.
 *
 * Shape of the shipped set (decision 2026-12-02, one model family for the whole
 * set — see `tools/paleo-keyframe-plan.ts`):
 *   • 42 baked keyframes from **CAO2024** (Cao et al. 2024, CC BY 4.0), served
 *     by the GPlates Web Service at bake time only; 1800–0 Ma, no gaps.
 *   • 32 coastline keyframes at 2048×1024 (538.8–0 Ma) and 10 crust keyframes
 *     at 1024×512 (1800–590 Ma). Below ~540 Ma the model reconstructs
 *     **continental crust, not coastlines**, so those frames are a separate
 *     layer with their own on-screen label and lower confidence.
 *   • Ages and spans come from the generated table (`keyframes.generated.ts`),
 *     produced by `tools/bake-paleo-set.ts` from the keyframe plan.
 *
 * Reference-frame provenance, measured during M8d rather than assumed: CAO2024's
 * baked land masks are pixel-identical to MERDITH2021's at 150 and 300 Ma
 * (0.0 % differing pixels) and differ by 1.2 % at 540 Ma, so widening coverage
 * to 1.8 Ga did not move the Phanerozoic frames or the M8c prototype's look.
 * PALEOMAP PaleoCoastlines (S1) stays the documented cross-check for any future
 * re-bake; MULLER2022 differs by 21–31 % of the map and is not used.
 */
import { GENERATED_KEYFRAMES, type GeneratedKeyframe } from './keyframes.generated'
import type { PaleoSpan } from './select'

export type PaleoConfidence = 'high' | 'medium' | 'low' | 'illustrative'
export type PaleoLayer = 'coastlines' | 'crust'

export interface PaleoAsset {
  id: string
  layer: PaleoLayer
  /** Age of the reconstruction itself, in Ma. */
  ma: number
  /** What fixes this age: an ICS boundary or an event anchor. */
  anchor: string
  /** Older bound (larger Ma). */
  fromMa: number
  /** Younger bound (smaller Ma). */
  toMa: number
  assetUrl: string
  representation: 'raster'
  sourceName: string
  sourceUrl: string
  citation: string
  license: string
  modelVersion: string
  resolution: string
  temporalResolution: string
  confidence: PaleoConfidence
  limitations: string[]
  /**
   * Longitude worth looking at when this keyframe first appears. The default
   * camera faces ~90°W, which for e.g. the Jurassic keyframe is open ocean.
   * Measured from the baked mask (area-weighted land in a 180° window).
   */
  focusLon?: number
  /** Measured dry-land share of the frame, in %. Sanity check, not a claim. */
  landPct: number
  /** What the HUD says the picture is, in words a user can trust. */
  hudLabel: string
}

interface BandMeta {
  sourceName: string
  sourceUrl: string
  citation: string
  license: string
  modelVersion: string
  confidence: PaleoConfidence
  limitations: string[]
  hudLabel: string
}

const FLAT_FILL =
  'flat land/ocean fill — the colours are presentational, not a biome, climate or bathymetry reconstruction'

export const PALEO_BANDS: Record<PaleoLayer, BandMeta> = {
  coastlines: {
    sourceName: 'Cao et al. (2024) plate model',
    sourceUrl: 'https://doi.org/10.1016/j.gsf.2024.101922',
    citation:
      'Cao, X., Collins, A., Pisarevsky, S., Flament, N., Li, S., Hasterok, D., Müller, R.D. (2024), "Earth\'s tectonic and plate boundary evolution over 1.8 billion years", Geoscience Frontiers 15:101922, https://doi.org/10.1016/j.gsf.2024.101922; dataset https://doi.org/10.5281/zenodo.13628813 — CAO2024 plate model; coastlines reconstructed at this age with the GPlates Web Service',
    license: 'CC BY 4.0',
    modelVersion: 'CAO2024',
    confidence: 'medium',
    limitations: [
      'continental outlines only — no palaeobathymetry or sea level, so shelf flooding is missing and dry land is overstated (33.6 % at 66 Ma)',
      'absolute longitude is only weakly constrained in a deep-time plate model',
      FLAT_FILL
    ],
    hudLabel: 'Reconstruction'
  },
  crust: {
    sourceName: 'Cao et al. (2024) plate model',
    sourceUrl: 'https://doi.org/10.1016/j.gsf.2024.101922',
    citation:
      'Cao, X., Collins, A., Pisarevsky, S., Flament, N., Li, S., Hasterok, D., Müller, R.D. (2024), "Earth\'s tectonic and plate boundary evolution over 1.8 billion years", Geoscience Frontiers 15:101922, https://doi.org/10.1016/j.gsf.2024.101922; dataset https://doi.org/10.5281/zenodo.13628813 — CAO2024 plate model; continental crust reconstructed at this age with the GPlates Web Service',
    license: 'CC BY 4.0',
    modelVersion: 'CAO2024',
    confidence: 'low',
    limitations: [
      'continental-crust reconstruction, NOT coastlines — these polygons are the extent of reconstructed crust; real coastlines lay elsewhere and the sea is not shown',
      'only where the model has crust data: an assembled supercontinent reads as separate blocks with gaps between them, not as one merged mass (measured at 1800 Ma: 7 % of the surface in scattered blocks)',
      'weakest band of the set: coarse 1024×512 keyframes, widely spaced in age',
      'the crust band reaches down to 564 Ma while the coastline band starts at the Cambrian base (538.8 Ma): Ediacaran ages in that window show reconstructed crust, not a coastline',
      'no palaeobathymetry, sea level or ice',
      FLAT_FILL
    ],
    hudLabel: 'Continental crust (not coastlines)'
  }
}

/**
 * Baked textures, resolved to URLs at build time. Eager URL globbing costs a
 * few kilobytes of strings in the bundle and still only fetches the texture the
 * selected keyframe actually needs.
 */
const PALEO_TEXTURES = import.meta.glob('../assets/paleo/*.png', {
  eager: true,
  query: '?url',
  import: 'default'
}) as Record<string, string>

function toAsset(f: GeneratedKeyframe): PaleoAsset | null {
  const band = PALEO_BANDS[f.layer]
  const url = PALEO_TEXTURES[`../assets/paleo/${f.id}.png`]
  if (url === undefined) {
    // Never show a partial set silently: the age falls back to the explicit
    // "no reconstruction" state instead, and the manifest test names the id.
    console.warn(`paleo manifest: missing baked texture for ${f.id}`)
    return null
  }
  return {
    id: f.id,
    layer: f.layer,
    ma: f.ma,
    anchor: f.anchor,
    fromMa: f.fromMa,
    toMa: f.toMa,
    assetUrl: url,
    representation: 'raster',
    sourceName: band.sourceName,
    sourceUrl: band.sourceUrl,
    citation: band.citation,
    license: band.license,
    modelVersion: band.modelVersion,
    resolution: `${f.width}×${f.width / 2}, equirectangular (plate carrée)`,
    temporalResolution: `one keyframe, shown from ${f.fromMa} to ${f.toMa} Ma`,
    confidence: band.confidence,
    limitations: band.limitations,
    focusLon: f.focusLon,
    landPct: f.landPct,
    hudLabel: band.hudLabel
  }
}

export const PALEO_ASSETS: PaleoAsset[] = GENERATED_KEYFRAMES.map(toAsset).filter(
  (a): a is PaleoAsset => a !== null
)

/** Credit line shown while a keyframe is on screen. */
export function paleoCredit(asset: PaleoAsset): string {
  return `${asset.hudLabel} ~${Math.round(asset.ma)} Ma · ${asset.sourceName}`
}

/**
 * Set-level coverage summary (V2.0a): what the settings dialog and the
 * uncovered-age HUD line are allowed to claim, generated from the manifest
 * rather than hardcoded — if the set grows, the wording follows it.
 * The model/license come from the first entry: sound while the set is one
 * model family (tests/paleo.test.ts asserts every frame is CAO2024), and a
 * future mixed-family set must extend this instead of inheriting it.
 */
export interface PaleoCoverageSummary {
  oldestMa: number
  youngestMa: number
  model: string
  license: string
  /** e.g. "1800 Ma → today · Cao et al. (2024) plate model · CC BY 4.0" */
  hudText: string
}

export function coverageSummary(assets: PaleoAsset[]): PaleoCoverageSummary | null {
  if (assets.length === 0) return null
  const oldestMa = Math.max(...assets.map((a) => a.fromMa))
  const youngestMa = Math.min(...assets.map((a) => a.toMa))
  const model = assets[0].modelVersion
  const license = assets[0].license
  const youngest = youngestMa <= 1 ? 'today' : `~${Math.round(youngestMa)} Ma`
  return {
    oldestMa,
    youngestMa,
    model,
    license,
    hudText: `~${Math.round(oldestMa)} Ma → ${youngest} · ${model} · ${license}`
  }
}

/**
 * Settings-dialog note: which span is missing when an age has no keyframe.
 * The crust band ends at 564 Ma and the coastline band starts at 538.8 Ma —
 * the Cambrian base. A coverage hole inside the claimed range is named as
 * such instead of reading like "the model just stops here". The shipped set
 * has no hole (tests/paleo.test.ts asserts contiguity); this is the guard.
 */
export function coverageHoleNote(spans: PaleoSpan[], ma: number): string | null {
  if (spans.some((a) => ma <= a.fromMa && ma >= a.toMa)) return null
  const younger = spans.filter((a) => a.fromMa < ma).sort((a, b) => b.fromMa - a.fromMa)[0]
  const older = spans.filter((a) => a.toMa > ma).sort((a, b) => a.toMa - b.toMa)[0]
  if (younger && older) {
    return `gap between the reconstructions at ~${Math.round(older.toMa)} Ma and ~${Math.round(younger.fromMa)} Ma`
  }
  return null
}
