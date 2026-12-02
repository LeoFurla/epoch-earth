/**
 * Paleogeography keyframe baker — single frame (M8 tool).
 *
 * Input: reconstructed coastlines as GeoJSON polygons in geographic degrees —
 * produced offline from a CC-BY plate model (the prototype used the GPlates
 * Web Service: GET /reconstruct/coastlines/?time=150&model=CAO2024&wrap=true).
 * Output: an equirectangular (2:1) PNG texture for the globe.
 *
 * The rasterisation and PNG encoding live in `paleo-bake-core.ts` and are
 * shared with `bake-paleo-set.ts` (the batch baker); the correctness notes —
 * per-polygon even-odd fill unioned across polygons, and the resulting
 * resolution-independent land fraction — are documented there.
 *
 * Usage: node tools/bake-paleo-frame.ts --in frame.geojson --out frame.png \
 *          [--width 2048] [--land "#c9b28c"] [--ocean "#123a63"]
 *
 * Note: `wrap=true` on the GWS request splits polygons at the antimeridian,
 * so the rings stay within [-180, 180] and need no extra dateline fixup.
 *
 * To bake the shipped keyframe set (ages, model, resolutions) use
 * `bake-paleo-set.ts` instead — it fetches, bakes and regenerates the manifest.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { encodePng, parseHex, polygonsFromGeoJSON, rasterizeLand } from './paleo-bake-core.ts'

const args = process.argv.slice(2)
const arg = (name: string, fallback: string): string => {
  const i = args.indexOf(`--${name}`)
  return i >= 0 && args[i + 1] !== undefined ? args[i + 1] : fallback
}

const inPath = arg('in', '')
const outPath = arg('out', '')
const W = Number(arg('width', '2048'))
const LAND = parseHex(arg('land', '#c9b28c'))
const OCEAN = parseHex(arg('ocean', '#123a63'))

if (!inPath || !outPath) {
  console.error('usage: --in <geojson> --out <png> [--width 2048]')
  process.exit(1)
}

const polygons = polygonsFromGeoJSON(readFileSync(inPath, 'utf8'))
const mask = rasterizeLand(polygons, W)
const png = encodePng(mask, LAND, OCEAN)

writeFileSync(outPath, png)
console.log(
  `${mask.polygons} polygons, ${mask.edges} scanline edges, ${mask.landPct.toFixed(1)}% land → ${outPath} (${(png.length / 1024).toFixed(0)} KB, ${mask.width}x${mask.height})`
)
