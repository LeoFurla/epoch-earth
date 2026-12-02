/**
 * Shareable URLs (M6): the page URL encodes age + scale (k) + camera pose +
 * the selected event. No account — opening the link restores the same view.
 *
 * Query shape:  ?ma=<Ma>&k=<3|4|5>&cam=<x,y,z>&ev=<event id>
 *
 * `ma` is absolute (not slider position, which depends on k), so the age
 * is unambiguous at any k. Written with history.replaceState (no history
 * spam) and parsed once on page load.
 */

import { T0_MA, type ScaleK } from '../time/mapping'
import { parseK } from '../state/kSetting'
import { parsePaleo } from '../state/paleoSetting'

export interface CameraPose {
  x: number
  y: number
  z: number
}

export interface ShareState {
  ma: number
  k: ScaleK
  cam: CameraPose
  eventId: string | null
  /**
   * V2.0a: a shared link *pins* the ancient-geography state for that load —
   * written as 1 or 0 whenever it is known, so a toggled-off view is also
   * shareable. Absent (undefined) writes nothing, keeping old links' shape.
   */
  paleo?: boolean
}

export interface ParsedShare {
  ma: number | null
  k: ScaleK | null
  cam: CameraPose | null
  eventId: string | null
  /**
   * ?paleo=1|0 pins ancient geography for this load (V2.0a). null = the
   * param is absent or malformed → the resolved setting applies. Old
   * `?paleo=1` links keep working verbatim.
   */
  paleo: boolean | null
}

// Must match the OrbitControls zoom clamps in GlobeScene.
const CAM_MIN = 1.4
const CAM_MAX = 6

const finite = (n: number): boolean => Number.isFinite(n)
const round3 = (n: number): number => Math.round(n * 1000) / 1000

function maFromToken(raw: string | null): number | null {
  if (raw === null) return null
  const n = Number(raw)
  if (!finite(n) || n < 0 || n > T0_MA) return null
  return n
}

function camFromToken(raw: string | null): CameraPose | null {
  if (raw === null) return null
  // Reject empty segments first: Number('') is 0, which would silently pass.
  const segs = raw.split(',')
  if (segs.length !== 3 || segs.some((seg) => seg.trim() === '')) return null
  const parts = segs.map(Number)
  if (!parts.every(finite)) return null
  const len = Math.hypot(parts[0], parts[1], parts[2])
  if (len <= 0) return null
  // Keep direction, clamp radius into the zoom range.
  const scale = Math.min(CAM_MAX, Math.max(CAM_MIN, len)) / len
  return {
    x: round3(parts[0] * scale),
    y: round3(parts[1] * scale),
    z: round3(parts[2] * scale)
  }
}

function eventFromToken(raw: string | null): string | null {
  if (raw === null || raw.length === 0 || raw.length > 200) return null
  return raw
}

export function parseShare(search: URLSearchParams | string): ParsedShare {
  const p = new URLSearchParams(search)
  return {
    ma: maFromToken(p.get('ma')),
    k: parseK(p.get('k')),
    cam: camFromToken(p.get('cam')),
    eventId: eventFromToken(p.get('ev')),
    paleo: parsePaleo(p.get('paleo'))
  }
}

export function encodeShare(st: ShareState): string {
  const p = new URLSearchParams()
  p.set('ma', st.ma === 0 ? '0' : st.ma.toPrecision(6))
  p.set('k', String(st.k))
  p.set('cam', `${round3(st.cam.x)},${round3(st.cam.y)},${round3(st.cam.z)}`)
  if (st.eventId !== null) p.set('ev', st.eventId)
  if (st.paleo === true) p.set('paleo', '1')
  else if (st.paleo === false) p.set('paleo', '0')
  return p.toString()
}
