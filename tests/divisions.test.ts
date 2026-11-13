import { describe, expect, it } from 'vitest'
import {
  divisionAt,
  tickBoundaries,
  EONS,
  ERAS,
  PERIODS,
  EPOCHS,
  ALL_DIVISIONS,
  type Division
} from '../src/data/divisions'
import { T0_MA, sliderFromMa, K_DEFAULT } from '../src/time/mapping'

/** Every division must be internally consistent and non-empty. */
function assertValid(list: Division[]) {
  for (const div of list) {
    expect(div.fromMa).toBeGreaterThan(div.toMa)
    expect(div.color).toMatch(/^#[0-9a-f]{6}$/i)
  }
}

describe('ICS 2023 divisions', () => {
  it('all divisions are consistent', () => {
    assertValid(EONS)
    assertValid(ERAS)
    assertValid(PERIODS)
    assertValid(EPOCHS)
  })

  it('eons tile the full timeline 4540 Ma → 0 with no gaps', () => {
    let expectedFrom = T0_MA
    for (const eon of EONS) {
      expect(eon.fromMa).toBeCloseTo(expectedFrom, 6)
      expectedFrom = eon.toMa
    }
    expect(expectedFrom).toBe(0)
  })

  it('each rank tiles its parent span: eras within eons, periods/epochs within eras/eons', () => {
    const checkChildren = (children: Division[], fromMa: number, toMa: number) => {
      let expectedFrom = fromMa
      for (const c of children) {
        expect(c.fromMa).toBeCloseTo(expectedFrom, 6)
        expect(c.toMa).toBeGreaterThanOrEqual(toMa)
        expectedFrom = c.toMa
      }
      expect(expectedFrom).toBeCloseTo(toMa, 6)
    }
    // Eras tile each eon that has them (Hadean has none in ICS 2023).
    checkChildren(
      ERAS.slice(0, 4), // Archean eras
      4031,
      2500
    )
    checkChildren(
      ERAS.slice(4, 7), // Proterozoic eras
      2500,
      538.8
    )
    checkChildren(ERAS.slice(7), // Phanerozoic eras
      538.8,
      0
    )
    // Periods tile each era/eon that has named periods.
    checkChildren(PERIODS.slice(0, 8), 2500, 720) // Proterozoic periods
    checkChildren(PERIODS.slice(8, 10), 720, 538.8) // Cryogenian + Ediacaran
    checkChildren(PERIODS.slice(10, 16), 538.8, 251.902) // Paleozoic periods
    checkChildren(PERIODS.slice(16, 19), 251.902, 66) // Mesozoic periods
    checkChildren(PERIODS.slice(19), 66, 0) // Cenozoic periods
  })

  it('divisionAt returns the right interval for representative ages', () => {
    const cases: Array<[number, { eon?: string; era?: string; period?: string }]> = [
      [4540, { eon: 'Hadean', era: undefined, period: undefined }],
      [4031, { eon: 'Archean', era: 'Eoarchean' }], // boundary: the younger interval that starts there
      [3500, { eon: 'Archean', era: 'Paleoarchean' }],
      [2450, { eon: 'Proterozoic', era: 'Paleoproterozoic', period: 'Siderian' }],
      [1300, { eon: 'Proterozoic', era: 'Mesoproterozoic', period: 'Ectasian' }],
      [900, { eon: 'Proterozoic', era: 'Neoproterozoic', period: 'Tonian' }],
      [690, { eon: 'Proterozoic', era: 'Neoproterozoic', period: 'Cryogenian' }],
      [540, { eon: 'Proterozoic', era: 'Neoproterozoic', period: 'Ediacaran' }],
      [538.8, { eon: 'Phanerozoic', era: 'Paleozoic', period: 'Cambrian' }],
      [500, { eon: 'Phanerozoic', era: 'Paleozoic', period: 'Cambrian' }],
      [66, { eon: 'Phanerozoic', era: 'Cenozoic', period: 'Paleogene' }],
      [66.1, { eon: 'Phanerozoic', era: 'Mesozoic', period: 'Cretaceous' }],
      [1.3, { eon: 'Phanerozoic', era: 'Cenozoic', period: 'Quaternary' }],
      [0, { eon: 'Phanerozoic', era: 'Cenozoic', period: 'Quaternary' }]
    ]
    for (const [ma, want] of cases) {
      const got = divisionAt(ma)
      expect(got.eon).toBe(want.eon ?? null)
      if (want.era !== undefined) expect(got.era).toBe(want.era)
      if (want.period !== undefined) expect(got.period).toBe(want.period)
    }
  })

  it('divisionAt covers every age on the timeline (no null eons/eras/periods where defined)', () => {
    for (let ma = 0; ma <= T0_MA; ma += 10) {
      const div = divisionAt(ma)
      expect(div.eon, `eon at ${ma} Ma`).not.toBeNull()
      if (ma < 4031) expect(div.era, `era at ${ma} Ma`).not.toBeNull()
      // Named periods exist from the Siderian (2500 Ma) onward.
      if (ma < 2500) expect(div.period, `period at ${ma} Ma`).not.toBeNull()
    }
  })

  it('tick boundaries are internal, sorted, and inside the slider track', () => {
    const ticks = tickBoundaries()
    expect(ticks.length).toBeGreaterThan(25)
    const mas = ticks.map((t) => t.ma)
    for (const ma of mas) {
      expect(ma).toBeGreaterThan(0)
      expect(ma).toBeLessThan(T0_MA)
    }
    for (let i = 1; i < mas.length; i++) {
      expect(mas[i]).toBeLessThanOrEqual(mas[i - 1]) // oldest → youngest
    }
    for (const t of ticks) {
      const pos = sliderFromMa(t.ma, K_DEFAULT)
      expect(pos).toBeGreaterThan(0)
      expect(pos).toBeLessThan(1)
    }
    // Spot-check known boundaries.
    expect(ticks.some((t) => t.name === 'Cambrian' && Math.abs(t.ma - 538.8) < 1e-9)).toBe(true)
    expect(ticks.some((t) => t.name === 'Cretaceous' && Math.abs(t.ma - 145) < 1e-9)).toBe(true)
  })

  it('has the expected division counts', () => {
    expect(EONS).toHaveLength(4)
    expect(ERAS).toHaveLength(10)
    expect(PERIODS).toHaveLength(22)
    expect(EPOCHS.length).toBeGreaterThanOrEqual(30)
    expect(ALL_DIVISIONS).toHaveLength(EONS.length + ERAS.length + PERIODS.length + EPOCHS.length)
  })
})
