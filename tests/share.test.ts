import { describe, expect, it } from 'vitest'
import { encodeShare, parseShare, type ShareState } from '../src/share/url'

describe('shareable URLs (M6)', () => {
  it('encodes age, k, camera and event', () => {
    const q = encodeShare({ ma: 350, k: 4, cam: { x: 0, y: 0.6, z: 3.2 }, eventId: 'first-life' })
    expect(q).toBe('ma=350.000&k=4&cam=0%2C0.6%2C3.2&ev=first-life')
  })

  it('omits the event param when nothing is selected', () => {
    const q = encodeShare({ ma: 0, k: 5, cam: { x: 1.5, y: 0, z: 2 }, eventId: null })
    expect(q).toBe('ma=0&k=5&cam=1.5%2C0%2C2')
  })

  it('keeps small ages precise (day-level in recent time)', () => {
    const ma = 0.00096 // ≈ 1066 CE
    const q = encodeShare({ ma, k: 4, cam: { x: 0, y: 0.6, z: 3.2 }, eventId: null })
    expect(parseShare(q).ma).toBeCloseTo(ma, 9)
  })

  it('round-trips a full state', () => {
    const st: ShareState = { ma: 717, k: 3, cam: { x: -1.2, y: 0.8, z: 2.4 }, eventId: 'sturtian-snowball' }
    const parsed = parseShare(encodeShare(st))
    expect(parsed.ma).toBeCloseTo(717, 6)
    expect(parsed.k).toBe(3)
    expect(parsed.cam).toEqual({ x: -1.2, y: 0.8, z: 2.4 })
    expect(parsed.eventId).toBe('sturtian-snowball')
  })

  it('rejects malformed values instead of trusting the URL', () => {
    const parsed = parseShare('?ma=-5&k=9&cam=0,a,2&ev=')
    expect(parsed.ma).toBeNull()
    expect(parsed.k).toBeNull()
    expect(parsed.cam).toBeNull()
    expect(parsed.eventId).toBeNull()

    const out = parseShare('?ma=9999&k=xyz&cam=1,2&ev=x')
    expect(out.ma).toBeNull() // beyond the timeline limit
    expect(out.k).toBeNull()
    expect(out.cam).toBeNull() // only two components

    // Empty segments: Number('') is 0 — must be rejected, not coerced.
    expect(parseShare('?cam=1.4,,2').cam).toBeNull()
    expect(parseShare('?cam=,,').cam).toBeNull()
  })

  it('clamps camera radius into the zoom range, keeping direction', () => {
    // far away → pulled in to 6
    const far = parseShare('?cam=0,0,30')
    expect(far.cam).toEqual({ x: 0, y: 0, z: 6 })
    // inside the globe → pushed out to 1.4
    const near = parseShare('?cam=0,0,0.2')
    expect(Math.hypot(near.cam!.x, near.cam!.y, near.cam!.z)).toBeCloseTo(1.4, 6)
    // valid pose passes through
    const ok = parseShare('?cam=0,0.6,3.2')
    expect(ok.cam).toEqual({ x: 0, y: 0.6, z: 3.2 })
  })

  it('ignores unknown and empty params', () => {
    const parsed = parseShare('?other=1')
    expect(parsed.ma).toBeNull()
    expect(parsed.k).toBeNull()
    expect(parsed.cam).toBeNull()
    expect(parsed.eventId).toBeNull()
  })
})
