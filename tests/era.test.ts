import { describe, expect, it } from 'vitest'
import { eraState, atmoColor, oceanColor, smoothstep, ATMO_PRE_GOE, ATMO_MODERN, OCEAN_ANOXIC, OCEAN_MODERN } from '../src/globe/era'
import { T0_MA } from '../src/time/mapping'

describe('era visual weights', () => {
  it('smoothstep behaves as expected', () => {
    expect(smoothstep(0, 1, -1)).toBe(0)
    expect(smoothstep(0, 1, 0)).toBe(0)
    expect(smoothstep(0, 1, 0.5)).toBeCloseTo(0.5, 6)
    expect(smoothstep(0, 1, 1)).toBe(1)
    expect(smoothstep(0, 1, 2)).toBe(1)
  })

  it('Hadean: full lava, hazy atmosphere, no clouds', () => {
    const st = eraState(4500)
    expect(st.lava).toBeCloseTo(1, 6)
    expect(st.atmo).toBeCloseTo(0, 6)
    expect(st.ice).toBeCloseTo(0, 6)
    expect(st.clouds).toBeCloseTo(0, 6)
  })

  it('clouds are gated on the GOE: none pre-GOE, full after ~2100 Ma', () => {
    expect(eraState(3000).clouds).toBeCloseTo(0, 6)
    expect(eraState(2250).clouds).toBeGreaterThan(0)
    expect(eraState(2250).clouds).toBeLessThan(1)
    expect(eraState(2100).clouds).toBeCloseTo(1, 6)
    expect(eraState(500).clouds).toBeCloseTo(1, 6)
    expect(eraState(0).clouds).toBeCloseTo(1, 6)
  })

  it('lava fades out below the Hadean and is gone by 3800 Ma', () => {
    expect(eraState(4031).lava).toBeCloseTo(1, 6)
    expect(eraState(3900).lava).toBeGreaterThan(0)
    expect(eraState(3900).lava).toBeLessThan(1)
    expect(eraState(3800).lava).toBeCloseTo(0, 6)
    expect(eraState(3000).lava).toBe(0)
  })

  it('atmosphere is hazy before the GOE and modern blue after', () => {
    expect(eraState(3000).atmo).toBeCloseTo(0, 6)
    expect(eraState(2350).atmo).toBeGreaterThan(0)
    expect(eraState(2350).atmo).toBeLessThan(1)
    expect(eraState(2250).atmo).toBeCloseTo(1, 6)
    expect(eraState(0).atmo).toBeCloseTo(1, 6)
  })

  it('Snowball glaciations drive ice coverage', () => {
    // Sturtian (717–660 Ma)
    expect(eraState(740).ice).toBeCloseTo(0, 6)
    expect(eraState(690).ice).toBeCloseTo(1, 3)
    expect(eraState(670).ice).toBeGreaterThan(0.6) // fading at the younger end
    // Marinoan (650–635 Ma)
    expect(eraState(645).ice).toBeGreaterThan(0.5)
    // Huronian (2400–2050 Ma)
    expect(eraState(2250).ice).toBeGreaterThan(0.9)
    expect(eraState(2500).ice).toBeCloseTo(0, 6)
    // No full Snowball in between (e.g. Cambrian)
    expect(eraState(500).ice).toBeCloseTo(0, 6)
  })

  it('Quaternary carries a light ice tint, modern day is nearly ice-free', () => {
    expect(eraState(1.5).ice).toBeGreaterThan(0.15)
    expect(eraState(1.5).ice).toBeLessThan(0.5)
    expect(eraState(0).ice).toBeLessThan(0.1)
  })

  it('weights are continuous: no visible jumps while scrubbing (crossfades, never hard swaps)', () => {
    let prev = eraState(T0_MA)
    for (let ma = T0_MA; ma >= 0; ma -= 1) {
      const st = eraState(ma)
      for (const key of ['lava', 'ice', 'atmo', 'ocean', 'clouds'] as const) {
        expect(Math.abs(st[key] - prev[key]), `${key} at ${ma} Ma`).toBeLessThanOrEqual(0.5)
      }
      prev = st
    }
  })

  it('weights always stay in [0, 1]', () => {
    for (let ma = 0; ma <= T0_MA; ma += 25) {
      const st = eraState(ma)
      for (const key of ['lava', 'ice', 'atmo', 'ocean', 'clouds'] as const) {
        expect(st[key]).toBeGreaterThanOrEqual(0)
        expect(st[key]).toBeLessThanOrEqual(1)
      }
    }
  })

  it('atmoColor blends haze → blue and matches both ends exactly', () => {
    expect(atmoColor(0)[0]).toBeCloseTo(ATMO_PRE_GOE[0], 6)
    expect(atmoColor(1)[2]).toBeCloseTo(ATMO_MODERN[2], 6)
    const mid = atmoColor(0.5)
    expect(mid[0]).toBeGreaterThan(ATMO_MODERN[0])
    expect(mid[0]).toBeLessThan(ATMO_PRE_GOE[0])
  })

  // V2.0a follow-up: an uncovered age renders an illustrative ocean world, and
  // its sea colour is what stops that world from reading modern.
  it('the sea palette is anoxic before the GOE and modern blue after it', () => {
    expect(eraState(4540).ocean).toBeCloseTo(0, 6)
    expect(eraState(3000).ocean).toBeCloseTo(0, 6)
    expect(eraState(2400).ocean).toBeCloseTo(0, 6)
    expect(eraState(2225).ocean).toBeGreaterThan(0) // mid ramp: a crossfade, never a switch
    expect(eraState(2225).ocean).toBeLessThan(1)
    expect(eraState(2050).ocean).toBeCloseTo(1, 6)
    expect(eraState(540).ocean).toBeCloseTo(1, 6)
    expect(eraState(0).ocean).toBeCloseTo(1, 6)
  })

  it('the sea ramp stays inside the band it claims (anoxic above 2400 Ma, modern below 2050 Ma)', () => {
    for (let ma = 2400; ma <= T0_MA; ma += 10) {
      expect(eraState(ma).ocean, `ocean at ${ma} Ma`).toBeCloseTo(0, 6)
    }
    for (let ma = 0; ma <= 2050; ma += 10) {
      expect(eraState(ma).ocean, `ocean at ${ma} Ma`).toBeCloseTo(1, 6)
    }
  })

  it('oceanColor blends euxinic green-grey → modern blue and matches both ends', () => {
    const anoxic = oceanColor(0)
    const modern = oceanColor(1)
    expect(anoxic[0]).toBeCloseTo(OCEAN_ANOXIC[0], 6)
    expect(modern[2]).toBeCloseTo(OCEAN_MODERN[2], 6)
    // The palette claim has to survive in the numbers: pre-GOE sea reads
    // green-dominant, modern sea reads blue-dominant.
    expect(anoxic[1]).toBeGreaterThan(anoxic[2])
    expect(modern[2]).toBeGreaterThan(modern[1])
    const mid = oceanColor(0.5)
    expect(mid[2]).toBeGreaterThan(OCEAN_ANOXIC[2])
    expect(mid[2]).toBeLessThan(OCEAN_MODERN[2])
  })
})
