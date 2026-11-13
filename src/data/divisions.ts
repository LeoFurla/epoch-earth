/**
 * ICS 2023 geologic divisions (published chart edition 2023-09, CGMW colors).
 * Source: i-c-stratigraphy/chart (stratigraphy.org), via the ICS 2023-09
 * dataset (vygstep/strat_chart, ChronostratChart2023-09). Bundled
 * client-side (decision #19) — static, tiny, no API call.
 *
 * Convention (mirrors events): fromMa = older bound (larger), toMa =
 * younger bound (smaller). A division spans [toMa, fromMa): the boundary
 * age fromMa belongs to the division that BEGINS there.
 *
 * Note: the ICS Hadean base is 4567 Ma; this app's timeline starts at
 * T0 = 4540 Ma, so the Hadean here starts at 4540.
 */

import { T0_MA } from '../time/mapping'

export type Rank = 'eon' | 'era' | 'period' | 'epoch'

export interface Division {
  rank: Rank
  name: string
  fromMa: number // older bound
  toMa: number // younger bound
  color: string // CGMW hex, e.g. '#7FA056'
}

const d = (rank: Rank, name: string, fromMa: number, toMa: number, color: string): Division =>
  ({ rank, name, fromMa, toMa, color })

export const EONS: Division[] = [
  d('eon', 'Hadean', 4540, 4031, '#AE027E'),
  d('eon', 'Archean', 4031, 2500, '#F0047F'),
  d('eon', 'Proterozoic', 2500, 538.8, '#F73563'),
  d('eon', 'Phanerozoic', 538.8, 0, '#9AD9DD')
]

export const ERAS: Division[] = [
  d('era', 'Eoarchean', 4031, 3600, '#DA037F'),
  d('era', 'Paleoarchean', 3600, 3200, '#F4449F'),
  d('era', 'Mesoarchean', 3200, 2800, '#F768A9'),
  d('era', 'Neoarchean', 2800, 2500, '#F99BC1'),
  d('era', 'Paleoproterozoic', 2500, 1600, '#F74370'),
  d('era', 'Mesoproterozoic', 1600, 1000, '#FDB462'),
  d('era', 'Neoproterozoic', 1000, 538.8, '#FEB342'),
  d('era', 'Paleozoic', 538.8, 251.902, '#99C08D'),
  d('era', 'Mesozoic', 251.902, 66, '#67C5CA'),
  d('era', 'Cenozoic', 66, 0, '#F2F91D')
]

export const PERIODS: Division[] = [
  d('period', 'Siderian', 2500, 2300, '#F74F7C'),
  d('period', 'Rhyacian', 2300, 2050, '#F75B89'),
  d('period', 'Orosirian', 2050, 1800, '#F76898'),
  d('period', 'Statherian', 1800, 1600, '#F875A7'),
  d('period', 'Calymmian', 1600, 1400, '#FDC07A'),
  d('period', 'Ectasian', 1400, 1200, '#FDCC8A'),
  d('period', 'Stenian', 1200, 1000, '#FED99A'),
  d('period', 'Tonian', 1000, 720, '#FEBF4E'),
  d('period', 'Cryogenian', 720, 635, '#FECC5C'),
  d('period', 'Ediacaran', 635, 538.8, '#FED96A'),
  d('period', 'Cambrian', 538.8, 485.4, '#7FA056'),
  d('period', 'Ordovician', 485.4, 443.8, '#009270'),
  d('period', 'Silurian', 443.8, 419.2, '#B3E1B6'),
  d('period', 'Devonian', 419.2, 358.9, '#CB8C37'),
  d('period', 'Carboniferous', 358.9, 298.9, '#67A599'),
  d('period', 'Permian', 298.9, 251.902, '#F04028'),
  d('period', 'Triassic', 251.902, 201.4, '#812B92'),
  d('period', 'Jurassic', 201.4, 145, '#34B2C9'),
  d('period', 'Cretaceous', 145, 66, '#7FC64E'),
  d('period', 'Paleogene', 66, 23.03, '#FD9A52'),
  d('period', 'Neogene', 23.03, 2.58, '#FFE619'),
  d('period', 'Quaternary', 2.58, 0, '#F9F97F')
]

/**
 * Epochs (series) for the Phanerozoic only — Precambrian series are
 * informal and omitted in v1. Ordovician/Devonian/Permian rows use the
 * informal Early/Middle/Late series as published on the ICS chart.
 */
export const EPOCHS: Division[] = [
  d('epoch', 'Terreneuvian', 538.8, 521, '#8CB06C'),
  d('epoch', 'Miaolingian', 521, 509, '#A6CF86'),
  d('epoch', 'Furongian', 509, 485.4, '#B3E095'),
  d('epoch', 'Early Ordovician', 485.4, 470, '#1A9D6F'),
  d('epoch', 'Middle Ordovician', 470, 458.4, '#4DB47E'),
  d('epoch', 'Late Ordovician', 458.4, 443.8, '#7FCA93'),
  d('epoch', 'Llandovery', 443.8, 433.4, '#99D7B3'),
  d('epoch', 'Wenlock', 433.4, 427.4, '#B3E1C2'),
  d('epoch', 'Ludlow', 427.4, 423, '#BFE6CF'),
  d('epoch', 'Pridoli', 423, 419.2, '#E6F5E1'),
  d('epoch', 'Early Devonian', 419.2, 393.3, '#E5AC4D'),
  d('epoch', 'Middle Devonian', 393.3, 382.7, '#F1C868'),
  d('epoch', 'Late Devonian', 382.7, 358.9, '#F1E19D'),
  d('epoch', 'Early Mississippian', 358.9, 346.7, '#80AB6C'),
  d('epoch', 'Middle Mississippian', 346.7, 330.9, '#99B46C'),
  d('epoch', 'Late Mississippian', 330.9, 323.2, '#B3BE6C'),
  d('epoch', 'Early Pennsylvanian', 323.2, 315.2, '#8CBEB4'),
  d('epoch', 'Middle Pennsylvanian', 315.2, 307, '#A6C7B7'),
  d('epoch', 'Late Pennsylvanian', 307, 298.9, '#BFD0BA'),
  d('epoch', 'Cisuralian', 298.9, 273.01, '#EF5845'),
  d('epoch', 'Guadalupian', 273.01, 259.51, '#FB745C'),
  d('epoch', 'Lopingian', 259.51, 251.902, '#FBA794'),
  d('epoch', 'Early Triassic', 251.902, 247.2, '#983999'),
  d('epoch', 'Middle Triassic', 247.2, 237, '#B168B1'),
  d('epoch', 'Late Triassic', 237, 201.4, '#BD8CC3'),
  d('epoch', 'Early Jurassic', 201.4, 174.7, '#42AED0'),
  d('epoch', 'Middle Jurassic', 174.7, 161.5, '#80CFD8'),
  d('epoch', 'Late Jurassic', 161.5, 145, '#B3E3EE'),
  d('epoch', 'Early Cretaceous', 145, 100.5, '#8CCD57'),
  d('epoch', 'Late Cretaceous', 100.5, 66, '#A6D84A'),
  d('epoch', 'Paleocene', 66, 56, '#FDA75F'),
  d('epoch', 'Eocene', 56, 33.9, '#FDB46C'),
  d('epoch', 'Oligocene', 33.9, 23.03, '#FEC07A'),
  d('epoch', 'Miocene', 23.03, 5.333, '#FFFF00'),
  d('epoch', 'Pliocene', 5.333, 2.58, '#FFFF99'),
  d('epoch', 'Pleistocene', 2.58, 0.0117, '#FFEFAF'),
  d('epoch', 'Holocene', 0.0117, 0, '#FEEBD2')
]

export const ALL_DIVISIONS: Division[] = [...EONS, ...ERAS, ...PERIODS, ...EPOCHS]

const RANKS: Record<Rank, Division[]> = { eon: EONS, era: ERAS, period: PERIODS, epoch: EPOCHS }

export interface DivisionAt {
  eon: string | null
  era: string | null
  period: string | null
  epoch: string | null
}

/**
 * Find the division of each rank containing age `ma` (in Ma).
 * A division spans (toMa, fromMa]; a boundary age belongs to the
 * division that starts (begins) there — the younger one. ma = 0
 * (today) is the youngest division of each rank.
 */
export function divisionAt(ma: number): DivisionAt {
  const lookup = (rank: Rank): string | null => {
    const list = RANKS[rank] // ordered oldest → youngest
    if (ma <= 0) return list[list.length - 1].name // "today" = youngest division
    for (const div of list) {
      // ma in (toMa, fromMa]: a boundary age belongs to the division that
      // BEGINS (starts) at that age — the younger one.
      if (ma > div.toMa && ma <= div.fromMa) return div.name
    }
    return null
  }
  return { eon: lookup('eon'), era: lookup('era'), period: lookup('period'), epoch: lookup('epoch') }
}

/**
 * Internal boundary ages (0 < ma < T0) of eons/eras/periods, for the
 * slider ticks. Each entry is the division that BEGINS at that age.
 */
export interface TickBoundary {
  ma: number
  color: string
  rank: Rank
  name: string
}

export function tickBoundaries(): TickBoundary[] {
  return ALL_DIVISIONS.filter((div) => div.rank !== 'epoch' && div.fromMa > 0 && div.fromMa < T0_MA)
    .map((div) => ({ ma: div.fromMa, color: div.color, rank: div.rank, name: div.name }))
    .sort((a, b) => b.ma - a.ma) // oldest → youngest
}
