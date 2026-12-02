/**
 * Paleogeography keyframe baker (M8 prototype tool).
 *
 * Input: reconstructed coastlines as GeoJSON polygons in geographic degrees —
 * produced offline from a CC-BY plate model (the prototype used the GPlates
 * Web Service: GET /reconstruct/coastlines/?time=150&model=MERDITH2021&wrap=true).
 * Output: an equirectangular (2:1) PNG texture for the globe.
 *
 * No geospatial dependency: land/ocean is a scanline even-odd fill of the
 * polygon rings in plate carrée, and the PNG is written with Node's zlib.
 * This keeps the pipeline reproducible inside the existing node:24-slim
 * container (no GDAL, no Python, no desktop GIS).
 *
 * Usage: node tools/bake-paleo-frame.mjs --in frame.geojson --out frame.png \
 *          [--width 2048] [--land "#c9b28c"] [--ocean "#123a63"]
 *
 * Note: `wrap=true` on the GWS request splits polygons at the antimeridian,
 * so the rings here stay within [-180, 180] and need no extra dateline fixup.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { deflateSync } from 'node:zlib'

interface GeoFeature {
  type: string
  geometry?: { type: string; coordinates: number[][][] }
}

const args = process.argv.slice(2)
const arg = (name: string, fallback: string): string => {
  const i = args.indexOf(`--${name}`)
  return i >= 0 && args[i + 1] !== undefined ? args[i + 1] : fallback
}

const inPath = arg('in', '')
const outPath = arg('out', '')
const W = Number(arg('width', '2048'))
const H = W / 2
const LAND = parseHex(arg('land', '#c9b28c'))
const OCEAN = parseHex(arg('ocean', '#123a63'))

if (!inPath || !outPath) {
  console.error('usage: --in <geojson> --out <png> [--width 2048]')
  process.exit(1)
}

function parseHex(hex: string): [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex)
  if (!m) throw new Error(`bad colour ${hex}`)
  const n = parseInt(m[1], 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

const geo = JSON.parse(readFileSync(inPath, 'utf8')) as { features: GeoFeature[] }
// GeoJSON: the geometry (not the feature) carries the type. Only Polygon
// geometries appear in a reconstructed-coastlines response; MultiPolygon and
// LineString would need extra handling and are treated as absent here.
const polygons = geo.features
  .filter((f) => f?.geometry?.type === 'Polygon' && f.geometry.coordinates?.length)
  .map((f) => f.geometry.coordinates)

/**
 * Rasterisation: per-polygon scanline crossings (half-open [lo, hi) rule so a
 * vertex is never counted twice), even-odd pairing per polygon (a polygon's
 * inner rings are its holes), then a **union** bitmap across polygons.
 * Unioning matters: the reconstructed continent polygons overlap each other,
 * so summing their spans double-counts the overlap and inflates the land area
 * (measured: 162 % at 2048 px when summed, 28.8 % unioned — and the unioned
 * figure is resolution-independent, which is the check that it is right).
 */
const latToY = (lat: number): number => ((90 - lat) / 180) * H
const land = new Uint8Array(W * H)
let filled = 0
let edges = 0

for (const rings of polygons) {
  const rowsByY = new Map<number, number[]>()
  for (const ring of rings) {
    for (let i = 0; i + 1 < ring.length; i++) {
      const [lon0, lat0] = ring[i]
      const [lon1, lat1] = ring[i + 1]
      if (lat0 === lat1) continue // horizontal edges create no crossing
      const lo = Math.min(lat0, lat1)
      const hi = Math.max(lat0, lat1)
      const from = Math.max(0, Math.floor(latToY(hi)))
      const to = Math.min(H - 1, Math.ceil(latToY(lo)) - 1)
      for (let y = from; y <= to; y++) {
        const lat = 90 - (y + 0.5) * (180 / H)
        if (lat < lo || lat >= hi) continue
        const t = (lat - lat0) / (lat1 - lat0)
        const lon = lon0 + t * (lon1 - lon0)
        if (lon < -180 || lon > 180) continue
        const xs = rowsByY.get(y)
        if (xs) xs.push(((lon + 180) / 360) * W)
        else rowsByY.set(y, [((lon + 180) / 360) * W])
        edges++
      }
    }
  }
  for (const [y, xs] of rowsByY) {
    xs.sort((a, b) => a - b)
    const rowOff = y * W
    for (let i = 0; i + 1 < xs.length; i += 2) {
      const x0 = Math.max(0, Math.ceil(xs[i]))
      const x1 = Math.min(W, Math.ceil(xs[i + 1]))
      for (let x = x0; x < x1; x++) {
        if (!land[rowOff + x]) {
          land[rowOff + x] = 1
          filled++
        }
      }
    }
  }
}

const rgb = Buffer.alloc(W * H * 3)
for (let i = 0; i < W * H; i++) {
  const [r, g, b] = land[i] ? LAND : OCEAN
  rgb[i * 3] = r
  rgb[i * 3 + 1] = g
  rgb[i * 3 + 2] = b
}

// ---- PNG (8-bit RGB, no filtering) ----
const raw = Buffer.alloc(H * (W * 3 + 1))
for (let y = 0; y < H; y++) {
  raw[y * (W * 3 + 1)] = 0 // filter: None
  rgb.copy(raw, y * (W * 3 + 1) + 1, y * W * 3, (y + 1) * W * 3)
}

const table = (() => {
  const t = new Int32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    t[n] = c
  }
  return t
})()

function crc32(buf: Buffer): number {
  let c = 0xffffffff
  for (let i = 0; i < buf.length; i++) c = table[(c ^ buf[i]) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const t = Buffer.from(type, 'ascii')
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(Buffer.concat([t, data])))
  return Buffer.concat([len, t, data, crc])
}

const ihdr = Buffer.alloc(13)
ihdr.writeUInt32BE(W, 0)
ihdr.writeUInt32BE(H, 4)
ihdr[8] = 8 // bit depth
ihdr[9] = 2 // colour type: truecolour RGB
const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk('IHDR', ihdr),
  chunk('IDAT', deflateSync(raw, { level: 9 })),
  chunk('IEND', Buffer.alloc(0))
])

writeFileSync(outPath, png)
console.log(
  `${polygons.length} polygons, ${edges} scanline edges, ${(filled / (W * H) * 100).toFixed(1)}% land → ${outPath} (${(png.length / 1024).toFixed(0)} KB, ${W}x${H})`
)
