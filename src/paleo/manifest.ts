/**
 * Paleo asset manifest (M8 prototype, concept §7.5).
 *
 * The manifest is what the app is allowed to claim: an age only gets a
 * reconstruction if a manifest entry covers it, and every entry carries its
 * own source, citation, license, resolution and limitations. One entry exists
 * (Late Jurassic, 150 Ma); this milestone is a prototype, not an asset set.
 *
 * Asset provenance (M8 memo: ideas/earth/FEATURES/m8-paleo-sources.md):
 * coastlines at 150 Ma reconstructed from the CC-BY MERDITH2021 plate model
 * (GPlates Web Service, `wrap=true`), then baked to a 2048×1024 equirectangular
 * land/ocean map by `tools/bake-paleo-frame.ts` — no GDAL, no desktop GIS.
 * The GWS is a prototyping tool only: the shipped app serves the baked file
 * and never calls a third-party service at runtime.
 */
import frame150Ma from '../assets/paleo/coastlines-150ma-merdith2021.png'

export type PaleoConfidence = 'high' | 'medium' | 'low' | 'illustrative'

export interface PaleoAsset {
  id: string
  layer: string
  /** Older bound (larger Ma). */
  fromMa: number
  /** Younger bound (smaller Ma). */
  toMa: number
  assetUrl: string
  representation: 'raster' | 'vector' | 'precomputed-frame' | 'transform-set'
  sourceName: string
  sourceUrl: string
  citation: string
  license: string
  modelVersion?: string
  resolution?: string
  temporalResolution?: string
  confidence: PaleoConfidence
  limitations: string[]
  /**
   * Longitude worth looking at when this keyframe first appears. The default
   * camera faces ~90°W, which for the Jurassic keyframe means open ocean;
   * without this the prototype's first impression is a blue ball.
   */
  focusLon?: number
}

export const PALEO_ASSETS: PaleoAsset[] = [
  {
    id: 'coastlines-150ma-merdith2021',
    layer: 'coastlines',
    fromMa: 160,
    toMa: 140,
    assetUrl: frame150Ma,
    representation: 'raster',
    sourceName: 'Merdith et al. (2021) plate model',
    sourceUrl: 'https://doi.org/10.1016/j.earscirev.2020.103477',
    citation:
      'Merdith, A.S. et al. (2021), Earth-Science Reviews 211:103379 — MERDITH2021 plate model, coastlines reconstructed at 150 Ma',
    license: 'CC BY 4.0',
    modelVersion: 'MERDITH2021',
    resolution: '2048×1024, equirectangular (plate carrée)',
    temporalResolution: 'one keyframe, published span 160–140 Ma',
    confidence: 'medium',
    limitations: [
      'continental outlines only — no palaeobathymetry, sea level or shelf extent',
      'paleomagnetic reference frame: absolute longitude is not constrained',
      'flat land/ocean fill — the colours are presentational, not a biome or climate reconstruction'
    ],
    focusLon: 30
  }
]

/** Credit line shown while a keyframe is on screen. */
export function paleoCredit(asset: PaleoAsset): string {
  return `Reconstruction ~${Math.round((asset.fromMa + asset.toMa) / 2)} Ma · ${asset.sourceName}`
}
