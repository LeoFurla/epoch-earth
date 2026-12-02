/**
 * Batch paleogeography keyframe baker (M8d).
 *
 * Reads the keyframe plan (`paleo-keyframe-plan.ts`), fetches reconstructed
 * coastlines for each planned age from the GPlates Web Service, bakes each one
 * with the shared core (`paleo-bake-core.ts`) into `src/assets/paleo/`, and
 * regenerates `src/paleo/keyframes.generated.ts` — the manifest's geometry and
 * provenance table (age span, resolution, focus longitude, measured land
 * fraction, source stats).
 *
 * The GPlates Web Service is a BAKING TOOL ONLY: the app never calls a
 * third-party service at runtime, it serves the baked PNGs.
 *
 * Usage (node:24-slim, same container as the build — needs network):
 *   docker run --rm -v "$PWD":/app -w /app node:24-slim \
 *     node tools/bake-paleo-set.ts [--only <id substring>] [--check] [--delay 400]
 *
 * `--check` additionally rasterises a frame at half resolution and prints the
 * land-fraction delta: the unioned fill is resolution-independent, so a frame
 * whose two figures disagree is a broken bake, not a different coastline.
 *
 * `--dry` fetches and measures without writing any asset or the manifest.
 * `--only <substring>` restricts the run to matching ids (the manifest table is
 * only regenerated for a full run, so a partial run cannot lose provenance).
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { encodePng, focusLongitude, parseHex, polygonsFromGeoJSON, rasterizeLand } from './paleo-bake-core.ts'
import { generatedTableHeader, KEYFRAME_FIELDS, planKeyframes } from './paleo-keyframe-plan.ts'

const args = process.argv.slice(2)
const flag = (name: string): boolean => args.includes(`--${name}`)
const opt = (name: string, fallback: string): string => {
  const i = args.indexOf(`--${name}`)
  return i >= 0 && args[i + 1] !== undefined ? args[i + 1] : fallback
}

const GWS = 'https://gws.gplates.org/reconstruct/coastlines/'
const ASSET_DIR = 'src/assets/paleo'
const MANIFEST_FILE = 'src/paleo/keyframes.generated.ts'
const LAND = parseHex(opt('land', '#c9b28c'))
const OCEAN = parseHex(opt('ocean', '#123a63'))
const DELAY = Number(opt('delay', '400'))
const ONLY = opt('only', '')
const CHECK = flag('check')
/** Print stats without writing assets or regenerating the manifest table. */
const DRY = flag('dry')

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))

async function fetchCoastlines(model: string, ma: number): Promise<string> {
  const url = `${GWS}?time=${ma}&model=${model}&wrap=true`
  let lastError = ''
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(url)
      const text = await res.text()
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      // Parse rather than pattern-match the payload: a valid FeatureCollection
      // with a different key order must not fail the bake.
      const geo = JSON.parse(text) as { type?: string }
      if (geo.type !== 'FeatureCollection') throw new Error('not a FeatureCollection')
      return text
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err)
      await sleep(DELAY * attempt * 2)
    }
  }
  throw new Error(`fetch failed for ${model} @ ${ma} Ma: ${lastError}`)
}

const frames = planKeyframes().filter((f) => ONLY === '' || f.id.includes(ONLY))
mkdirSync(ASSET_DIR, { recursive: true })

console.log(`baking ${frames.length} keyframes (model family CAO2024)\n`)
const record = new Map<string, {
  landPct: number
  polygons: number
  focusLon: number
  sourceBytes: number
  assetBytes: number
}>()

let totalAssetBytes = 0
for (const f of frames) {
  const geojson = await fetchCoastlines(f.model, f.ma)
  const polygons = polygonsFromGeoJSON(geojson)
  if (polygons.length === 0) throw new Error(`${f.id}: no polygons returned`)
  const mask = rasterizeLand(polygons, f.width)
  const png = encodePng(mask, LAND, OCEAN)
  const focus = focusLongitude(mask)
  if (!DRY) writeFileSync(`${ASSET_DIR}/${f.id}.png`, png)
  totalAssetBytes += png.length

  const half = CHECK ? rasterizeLand(polygons, f.width / 2) : null
  const check = half
    ? ` | ${half.landPct.toFixed(1)}% at ${f.width / 2}px (Δ ${Math.abs(half.landPct - mask.landPct).toFixed(2)} pp)`
    : ''
  console.log(
    `${f.id.padEnd(28)} ${String(f.ma).padStart(7)} Ma  span ${f.fromMa.toFixed(1)}–${f.toMa.toFixed(1)}  ` +
      `${mask.landPct.toFixed(1)}% land  ${f.width}px  focus ${String(focus).padStart(5)}°  ` +
      `${(png.length / 1024).toFixed(0)} KB${check}`
  )
  if (half && Math.abs(half.landPct - mask.landPct) > 0.75) {
    // Unioned even-odd fill is resolution-independent; a disagreement here is a
    // broken bake (overlap double-count), not a genuinely different coastline.
    throw new Error(`${f.id}: land fraction is not resolution-independent (${mask.landPct}% vs ${half.landPct}%)`)
  }

  record.set(f.id, {
    landPct: Number(mask.landPct.toFixed(1)),
    polygons: mask.polygons,
    focusLon: focus,
    sourceBytes: geojson.length,
    assetBytes: png.length
  })
  await sleep(DELAY)
}

// The manifest table always describes the *whole* plan, so a `--only` or dry
// run can never drop provenance from it: regenerate only after a full bake.
const all = planKeyframes()
const partial = ONLY !== '' || DRY
if (partial) {
  console.log(
    `\n${DRY ? 'dry run' : 'partial run (--only)'}: ${MANIFEST_FILE} NOT regenerated — ` +
      `the table describes the whole plan, so bake without --only to update it.`
  )
} else {
  const body = all
    .map((f) => {
      const r = record.get(f.id)
      if (r === undefined) throw new Error(`${f.id} missing from this run; bake the full plan to regenerate the table`)
      const values: Record<string, string | number> = {
        id: `'${f.id}'`,
        layer: `'${f.layer}'`,
        ma: f.ma,
        anchor: `'${f.anchor}'`,
        fromMa: f.fromMa,
        toMa: f.toMa,
        width: f.width,
        landPct: r.landPct,
        polygons: r.polygons,
        focusLon: r.focusLon,
        sourceBytes: r.sourceBytes,
        assetBytes: r.assetBytes
      }
      // Keys emitted in KEYFRAME_FIELDS order, in that order only.
      return `  { ${KEYFRAME_FIELDS.map((gf) => `${gf.name}: ${values[gf.name]}`).join(', ')} }`
    })
    .join(',\n')
  writeFileSync(MANIFEST_FILE, `${generatedTableHeader()}${body}\n]\n`)
  console.log(
    `\n${all.length} keyframes → ${MANIFEST_FILE}; ${(totalAssetBytes / 1024 / 1024).toFixed(2)} MB of textures ` +
      `(${(totalAssetBytes / 1024).toFixed(0)} KB, ${(totalAssetBytes / (30 * 1024 * 1024) * 100).toFixed(1)} % of the 30 MB V2 budget)`
  )
}
