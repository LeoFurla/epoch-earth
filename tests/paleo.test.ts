/**
 * Paleo keyframe selection + manifest invariants (M8 prototype, concept §5/§7.5).
 *
 * The two rules that matter: an age only gets a reconstruction the manifest
 * actually covers, and an uncovered age gets null (the UI then shows the
 * explicit "no reconstruction" state instead of modern geography).
 */
import { describe, expect, it } from 'vitest'
import { coverageNote, selectFrame, type PaleoSpan } from '../src/paleo/select.ts'
import { PALEO_ASSETS, paleoCredit } from '../src/paleo/manifest.ts'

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

describe('shipped manifest', () => {
  it('describes every asset well enough to publish it', () => {
    expect(PALEO_ASSETS.length).toBeGreaterThanOrEqual(1)
    for (const a of PALEO_ASSETS) {
      expect(a.fromMa).toBeGreaterThan(a.toMa)
      expect(a.assetUrl.length).toBeGreaterThan(0)
      expect(a.sourceUrl.startsWith('http')).toBe(true)
      expect(a.citation.length).toBeGreaterThan(20)
      expect(a.license.length).toBeGreaterThan(0)
      expect(a.limitations.length).toBeGreaterThan(0)
      expect(['high', 'medium', 'low', 'illustrative']).toContain(a.confidence)
      expect(a.id).toMatch(/^[a-z0-9-]+$/)
    }
  })

  it('credits the reconstruction in the HUD line', () => {
    const line = paleoCredit(PALEO_ASSETS[0])
    expect(line).toContain('Reconstruction ~150 Ma')
    expect(line).toContain('Merdith')
  })
})
