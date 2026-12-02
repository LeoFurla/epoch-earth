/**
 * Shared paleogeography rasterisation core (M8).
 *
 * Reconstructed coastlines arrive as GeoJSON polygons in geographic degrees
 * (already reconstructed to the requested age, `wrap=true` so the rings stay
 * inside [-180, 180] and need no dateline fixup). This module turns them into
 * an equirectangular (2:1) land mask and a PNG texture for the globe.
 *
 * Rasterisation (the part that was measured, M8c): per-polygon scanline
 * crossings (half-open [lo, hi) rule so a vertex is never counted twice),
 * even-odd pairing **within** a polygon (its inner rings are holes), then a
 * **union** bitmap **across** polygons. Unioning matters: reconstructed
 * continent polygons overlap each other, so summing their spans double-counts
 * the overlap and inflates the land area (measured: 162 % at 2048 px when
 * summed, 28.8 % unioned). The unioned figure is resolution-independent
 * (28.8 % at 1024, 2048 and 4096 for 150 Ma) — that invariance is the check
 * that the fill is right, and `landPct` is reported by every bake for it.
 *
 * No geospatial dependency: no GDAL, no Python, no desktop GIS — Node zlib
 * writes the PNG.
 */
import { deflateSync } from 'node:zlib'

export interface GeoFeature {
  type: string
  geometry?: { type: string; coordinates: number[][][] }
}

/** RGB triple from `#rrggbb`. */
export function parseHex(hex: string): [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex)
  if (!m) throw new Error(`bad colour ${hex}`)
  const n = parseInt(m[1], 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/**
 * Polygon rings from a reconstructed-coastlines FeatureCollection. Only
 * Polygon geometries appear in that response; MultiPolygon and LineString
 * would need extra handling and are treated as absent.
 */
export function polygonsFromGeoJSON(raw: string): number[][][][] {
  const geo = JSON.parse(raw) as { features: GeoFeature[] }
  return geo.features
    .filter((f) => f?.geometry?.type === 'Polygon' && f.geometry.coordinates?.length)
    .map((f) => f.geometry!.coordinates)
}

export interface LandMask {
  width: number
  height: number
  /** row-major, 1 = land. */
  data: Uint8Array
  landPct: number
  polygons: number
  edges: number
}

export function rasterizeLand(polygons: number[][][][], width: number): LandMask {
  const W = width
  const H = W / 2
  const land = new Uint8Array(W * H)
  let filled = 0
  let edges = 0

  const latToY = (lat: number): number => ((90 - lat) / 180) * H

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
          const x = ((lon + 180) / 360) * W
          if (xs) xs.push(x)
          else rowsByY.set(y, [x])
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

  return {
    width: W,
    height: H,
    data: land,
    landPct: (filled / (W * H)) * 100,
    polygons: polygons.length,
    edges
  }
}

/**
 * The longitude worth looking at when a keyframe first appears. The default
 * camera faces ~90°W, which for e.g. the Jurassic keyframe is open ocean: the
 * frame then reads as a blue ball (measured in M8c).
 *
 * Chosen as the centre of the 180° window holding the most land, weighted by
 * sphere area (an equirectangular row's area shrinks with cos latitude, so a
 * raw pixel count would favour the poles). Scanned in 1° steps; the first
 * maximum wins, which keeps the choice deterministic.
 */
export function focusLongitude(mask: LandMask): number {
  const { width: W, height: H, data } = mask
  const col = new Float64Array(W)
  for (let y = 0; y < H; y++) {
    const lat = 90 - (y + 0.5) * (180 / H)
    const weight = Math.cos((lat * Math.PI) / 180)
    if (weight <= 0) continue
    const off = y * W
    for (let x = 0; x < W; x++) {
      if (data[off + x]) col[x] += weight
    }
  }
  // Prefix sums over the array twice, so a 180° window may wrap the dateline.
  const prefix = new Float64Array(2 * W + 1)
  for (let i = 0; i < 2 * W; i++) prefix[i + 1] = prefix[i] + col[i % W]

  const half = W / 2
  let best = -1
  let bestStart = 0
  for (let start = 0; start < W; start++) {
    const sum = prefix[start + half] - prefix[start]
    if (sum > best) {
      best = sum
      bestStart = start
    }
  }
  if (best <= 0) return 0 // no land at all: the caller's default view is fine
  // The window may wrap the dateline, so the centre can pass 180°: normalise
  // back into [-180, 180].
  let lon = ((bestStart + half / 2) / W) * 360 - 180
  if (lon > 180) lon -= 360
  return Math.round(lon)
}

// ---- PNG (8-bit RGB, filter: None) ----
const CRC_TABLE = (() => {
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
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8)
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

export function encodePng(
  mask: LandMask,
  land: [number, number, number],
  ocean: [number, number, number]
): Buffer {
  const { width: W, height: H, data } = mask
  const raw = Buffer.alloc(H * (W * 3 + 1))
  for (let y = 0; y < H; y++) {
    const rowOff = y * (W * 3 + 1)
    raw[rowOff] = 0 // filter: None
    let p = rowOff + 1
    const src = y * W
    for (let x = 0; x < W; x++) {
      const [r, g, b] = data[src + x] ? land : ocean
      raw[p++] = r
      raw[p++] = g
      raw[p++] = b
    }
  }

  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(W, 0)
  ihdr.writeUInt32BE(H, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 2 // colour type: truecolour RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0))
  ])
}
