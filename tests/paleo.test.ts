/**
 * Paleo keyframe selection + manifest invariants (M8, concept §5/§7.5).
 *
 * The two rules that matter: an age only gets a reconstruction the manifest
 * actually covers, and an uncovered age gets null (the UI then shows the
 * explicit "no reconstruction" state instead of modern geography).
 *
 * The shipped-set half of this file is what keeps the asset pipeline honest:
 * the manifest must describe textures that exist on disk, cover the ages it
 * claims without gaps or overlaps, and label the deep-time band as crust
 * rather than coastlines.
 */
import { existsSync, readFileSync, statSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { coverageNote, paleoVisualState, selectFrame, type PaleoSpan } from '../src/paleo/select.ts'
import { PALEO_ASSETS, PALEO_BANDS, coverageHoleNote, coverageSummary, paleoCredit } from '../src/paleo/manifest.ts'
import { GENERATED_KEYFRAMES } from '../src/paleo/keyframes.generated.ts'
import { generatedTableHeader, keyframeId, KEYFRAME_FIELDS, planKeyframes } from '../tools/paleo-keyframe-plan.ts'

const Jurassic: PaleoSpan & { id: string } = { id: 'j', fromMa: 160, toMa: 140 }
const Cretaceous: PaleoSpan & { id: string } = { id: 'k', fromMa: 120, toMa: 100 }
const frames = [Jurassic, Cretaceous]

describe('keyframe selection', () => {
  it('picks the frame whose span covers the age', () => {
    expect(selectFrame(frames, 150)?.id).toBe('j')
    expect(selectFrame(frames, 110)?.id).toBe('k')
    expect(selectFrame(frames, 160)?.id).toBe('j') // inclusive bounds
    expect(selectFrame(frames, 140)?.id).toBe('j')
  })

  it('returns null for ages with no coverage — no silent modern fallback', () => {
    expect(selectFrame(frames, 1400)).toBeNull() // older than every span
    expect(selectFrame(frames, 5)).toBeNull() // younger than every span
    expect(selectFrame(frames, 135)).toBeNull() // the gap between two keyframes
    expect(selectFrame([], 150)).toBeNull()
  })

  it('prefers the span centred nearest the age when spans overlap', () => {
    const wide: PaleoSpan & { id: string } = { id: 'wide', fromMa: 170, toMa: 90 }
    expect(selectFrame([...frames, wide], 155)?.id).toBe('j')
    expect(selectFrame([...frames, wide], 105)?.id).toBe('k') // nearest centre wins
  })

  it('explains what is covered when an age is not', () => {
    expect(coverageNote(frames, 1400)).toBe('Reconstructions exist back to ~160 Ma')
    expect(coverageNote(frames, 5)).toBe('Reconstructions exist down to ~100 Ma')
    expect(coverageNote(frames, 150)).toBeNull()
  })
})

describe('shipped keyframe set', () => {
  const sorted = [...PALEO_ASSETS].sort((a, b) => b.fromMa - a.fromMa)

  it('is a real set, not a prototype stub', () => {
    expect(PALEO_ASSETS.length).toBe(42)
    expect(GENERATED_KEYFRAMES.length).toBe(42)
    expect(new Set(PALEO_ASSETS.map((a) => a.id)).size).toBe(PALEO_ASSETS.length)
  })

  it('was generated, not hand-edited (header and field shape match the generator)', () => {
    const raw = readFileSync(new URL('../src/paleo/keyframes.generated.ts', import.meta.url), 'utf8')
    expect(raw.startsWith(generatedTableHeader())).toBe(true)
    expect(Object.keys(GENERATED_KEYFRAMES[0])).toEqual(KEYFRAME_FIELDS.map((f) => f.name))
  })

  it('matches the keyframe plan exactly (a stale generated table fails here)', () => {
    const planned = planKeyframes()
    expect(GENERATED_KEYFRAMES.length).toBe(planned.length)
    for (let i = 0; i < planned.length; i++) {
      const p = planned[i]
      const g = GENERATED_KEYFRAMES[i]
      expect(g.id, `keyframe ${i} id`).toBe(p.id)
      expect(g.layer).toBe(p.layer)
      expect(g.ma).toBe(p.ma)
      expect(g.anchor).toBe(p.anchor)
      expect(g.width).toBe(p.width)
      expect(g.fromMa).toBeCloseTo(p.fromMa, 9)
      expect(g.toMa).toBeCloseTo(p.toMa, 9)
    }
  })

  it('names a baked texture that exists on disk, byte for byte', () => {
    const baked = new Map(GENERATED_KEYFRAMES.map((g) => [g.id, g.assetBytes]))
    for (const a of PALEO_ASSETS) {
      const file = new URL(`../src/assets/paleo/${a.id}.png`, import.meta.url)
      expect(existsSync(file), `missing texture ${a.id}.png`).toBe(true)
      // Not just "a file with this name": the shipped bytes must be the bytes
      // the bake recorded, or the manifest's land fraction and focus longitude
      // describe a different picture than the app renders.
      expect(statSync(file).size, `texture size drift on ${a.id}.png`).toBe(baked.get(a.id))
      expect(a.assetUrl.length).toBeGreaterThan(0)
    }
  })

  it('covers 0–1800 Ma with no gap and no overlap', () => {
    expect(sorted[0].fromMa).toBe(1800) // the model's published oldest age
    expect(sorted[sorted.length - 1].toMa).toBe(0) // through to today
    for (let i = 0; i + 1 < sorted.length; i++) {
      const cur = sorted[i]
      const next = sorted[i + 1]
      expect(cur.fromMa).toBeGreaterThan(cur.toMa)
      // Spans meet at the midpoint between neighbouring keyframe ages.
      expect(next.fromMa).toBeCloseTo(cur.toMa, 6)
    }
  })

  it('never claims an age the model does not publish', () => {
    for (const a of PALEO_ASSETS) {
      expect(a.fromMa).toBeLessThanOrEqual(1800)
      expect(a.toMa).toBeGreaterThanOrEqual(0)
      expect(a.ma).toBeGreaterThan(a.toMa - 0.001)
      expect(a.ma).toBeLessThan(a.fromMa + 0.001)
    }
    expect(coverageNote(PALEO_ASSETS, 2500)).toBe('Reconstructions exist back to ~1800 Ma')
  })

  it('keeps the deep-time band labelled as crust, not coastlines', () => {
    const crust = PALEO_ASSETS.filter((a) => a.layer === 'crust')
    const coasts = PALEO_ASSETS.filter((a) => a.layer === 'coastlines')
    expect(crust.length).toBe(10)
    expect(coasts.length).toBe(32)
    for (const a of crust) {
      expect(a.confidence).toBe('low')
      expect(a.hudLabel).toContain('not coastlines')
      expect(a.limitations.join(' ').toLowerCase()).toContain('not coastlines')
      expect(paleoCredit(a)).toContain('Continental crust')
    }
    for (const a of coasts) expect(a.confidence).toBe('medium')
    // The crust band stops exactly where the coastline band starts (564.4 Ma,
    // the midpoint between the 590 Ma crust frame and the 538.8 Ma coastline
    // frame).
    expect(Math.min(...crust.map((a) => a.toMa))).toBeCloseTo(Math.max(...coasts.map((a) => a.fromMa)), 6)
  })

  it('reports land fractions that stay inside the measured bands', () => {
    for (const a of PALEO_ASSETS) {
      const range = a.layer === 'crust' ? [5, 20] : [20, 36]
      expect(a.landPct).toBeGreaterThan(range[0])
      expect(a.landPct).toBeLessThan(range[1])
    }
    // The assembly/breakup signal must survive in the numbers, not only the
    // pictures: Pangaea merged (273 Ma) > Jurassic rifting (145 Ma) > Cambrian.
    const at = (ma: number) => PALEO_ASSETS.find((a) => a.ma === ma)!.landPct
    expect(at(273.01)).toBeGreaterThan(at(145))
    expect(at(145)).toBeGreaterThan(at(538.8))
  })

  it('faces every keyframe at its own land, in one model family', () => {
    for (const a of PALEO_ASSETS) {
      expect(a.focusLon).toBeGreaterThanOrEqual(-180)
      expect(a.focusLon).toBeLessThanOrEqual(180)
      expect(a.modelVersion).toBe('CAO2024') // one reference frame for the whole set
      expect(a.sourceUrl.startsWith('http')).toBe(true)
      expect(a.citation.length).toBeGreaterThan(20)
      expect(a.license.length).toBeGreaterThan(0)
      expect(a.limitations.length).toBeGreaterThan(0)
      expect(['high', 'medium', 'low', 'illustrative']).toContain(a.confidence)
      expect(a.id).toBe(keyframeId(a.layer, a.ma, a.modelVersion))
    }
  })

  it('credits the reconstruction in the HUD line', () => {
    const jurassic = PALEO_ASSETS.find((a) => a.ma === 145)!
    expect(paleoCredit(jurassic)).toContain('Reconstruction ~145 Ma')
    expect(paleoCredit(jurassic)).toContain('Cao')
    expect(PALEO_BANDS.coastlines.license).toBe('CC BY 4.0')
    // A CC-BY dataset must be traceable from the manifest entry itself.
    for (const a of PALEO_ASSETS) {
      expect(a.citation).toContain('10.1016/j.gsf.2024.101922')
      expect(a.citation).toContain('zenodo.13628813')
    }
  })
})

describe('the three-case rule (V2.0a)', () => {
  const plan = GENERATED_KEYFRAMES

  it('a covered age with a resolved texture is a frame', () => {
    const cs = paleoVisualState(plan, PALEO_ASSETS, 300)
    expect(cs.kind).toBe('frame')
    if (cs.kind === 'frame') expect(cs.asset.id).toBe('coastlines-299ma-cao2024')
  })

  it('an age outside the claimed range is a documented gap, not a failure', () => {
    expect(paleoVisualState(plan, PALEO_ASSETS, 1801).kind).toBe('gap')
    expect(paleoVisualState(plan, PALEO_ASSETS, 4540).kind).toBe('gap')
  })

  it('a planned frame whose asset did not resolve is a failure, never a silent modern fallback', () => {
    // The shipped set resolves every texture, so simulate the manifest filter
    // dropping one frame: the age must report `failed`, not `gap`.
    const assets = PALEO_ASSETS.filter((a) => a.id !== 'coastlines-299ma-cao2024')
    const cs = paleoVisualState(plan, assets, 300)
    expect(cs.kind).toBe('failed')
    if (cs.kind === 'failed') expect(cs.span.id).toBe('coastlines-299ma-cao2024')
    // Every planned age must fail, not fall through to modern geography.
    for (const g of plan) {
      const missing = PALEO_ASSETS.filter((a) => a.id !== g.id)
      expect(paleoVisualState(plan, missing, g.ma).kind, `frame ${g.id}`).toBe('failed')
    }
  })

  it('a hole inside the claimed range is named as a hole', () => {
    // Synthetic plan with a gap at 280 Ma — what a future re-bake could leave.
    const young = { ...PALEO_ASSETS.find((a) => a.ma === 145)!, fromMa: 200, toMa: 100 }
    const old = { ...PALEO_ASSETS.find((a) => a.ma === 300)!, fromMa: 400, toMa: 350 }
    expect(paleoVisualState([old, young], [old, young], 280).kind).toBe('gap')
    expect(coverageHoleNote([old, young], 280)).toBe('gap between the reconstructions at ~350 Ma and ~200 Ma')
  })
})

describe('coverage wording (V2.0a)', () => {
  it('summarises the shipped set for the settings dialog', () => {
    const sum = coverageSummary(PALEO_ASSETS)!
    expect(sum.oldestMa).toBe(1800)
    expect(sum.youngestMa).toBe(0)
    expect(sum.model).toBe('CAO2024')
    expect(sum.license).toBe('CC BY 4.0')
    expect(sum.hudText).toBe('~1800 Ma → today · CAO2024 · CC BY 4.0')
  })

  it('is null on an empty set (the dialog says so instead of claiming coverage)', () => {
    expect(coverageSummary([])).toBeNull()
  })

  it('names a coverage hole inside the claimed range, if one ever appears', () => {
    const young = { ...PALEO_ASSETS.find((a) => a.ma === 145)!, fromMa: 200, toMa: 100 }
    const old = { ...PALEO_ASSETS.find((a) => a.ma === 300)!, fromMa: 400, toMa: 350 }
    // 350–200 Ma uncovered: the note names both flanking reconstructions.
    const note = coverageHoleNote([young, old], 280)
    expect(note).toBe('gap between the reconstructions at ~350 Ma and ~200 Ma')
    // Ages outside both spans are not a hole — they are simply uncovered.
    expect(coverageHoleNote([young, old], 500)).toBeNull()
    expect(coverageHoleNote([young, old], 50)).toBeNull()
    // The shipped contiguous set has no hole anywhere in its range.
    for (const ma of [1800, 1000, 560, 540, 300, 66, 1, 0]) {
      expect(coverageHoleNote(PALEO_ASSETS, ma), `age ${ma}`).toBeNull()
    }
  })
})
