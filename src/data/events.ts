/**
 * Event model (concept §7.2). fromMa = older bound, toMa = younger bound
 * (null = point event). Ages in Ma before present.
 */
export type EventCategory = 'geology' | 'life' | 'climate' | 'human'

export interface EpochEvent {
  id: string
  title: string
  fromMa: number // older bound
  toMa: number | null // younger bound; null = point event
  importance: 1 | 2 | 3 | 4 | 5
  category: EventCategory
}

/**
 * M1 vertical slice: ~20 hard-coded events with era coverage 4540 Ma → today.
 * (M3 replaces this with the repo-versioned curated seed file upserted into
 * the DB.)
 */
export const HARDCODED_EVENTS: EpochEvent[] = [
  { id: 'earth-formation', title: 'Earth forms from the solar nebula', fromMa: 4540, toMa: null, importance: 5, category: 'geology' },
  { id: 'oceans-condense', title: 'Oceans condense from a steam atmosphere', fromMa: 4400, toMa: 4100, importance: 3, category: 'geology' },
  { id: 'moon-formation', title: 'Giant impact forms the Moon', fromMa: 4500, toMa: null, importance: 4, category: 'geology' },
  { id: 'lhb', title: 'Late Heavy Bombardment', fromMa: 4100, toMa: 3800, importance: 4, category: 'geology' },
  { id: 'oldest-rocks', title: 'Oldest known rocks (Acasta gneiss)', fromMa: 4030, toMa: null, importance: 2, category: 'geology' },
  { id: 'first-life', title: 'First life — simple prokaryotic cells', fromMa: 3800, toMa: 3500, importance: 5, category: 'life' },
  { id: 'stromatolites', title: 'Stromatolite mats start building limestone', fromMa: 3470, toMa: null, importance: 2, category: 'life' },
  { id: 'great-oxidation', title: 'Great Oxidation Event — oxygen floods the air', fromMa: 2400, toMa: null, importance: 5, category: 'climate' },
  { id: 'first-eukaryotes', title: 'First eukaryotic (nucleus-bearing) cells', fromMa: 2100, toMa: null, importance: 4, category: 'life' },
  { id: 'sturtian-snowball', title: 'Snowball Earth (Sturtian glaciation)', fromMa: 717, toMa: 660, importance: 4, category: 'climate' },
  { id: 'ediacaran', title: 'Ediacaran biota — first large soft-bodied life', fromMa: 560, toMa: 541, importance: 4, category: 'life' },
  { id: 'cambrian', title: 'Cambrian Explosion — complex animals appear', fromMa: 539, toMa: null, importance: 5, category: 'life' },
  { id: 'devonian-forests', title: 'First forests spread over the land', fromMa: 400, toMa: 350, importance: 3, category: 'life' },
  { id: 'end-devonian', title: 'End-Devonian mass extinction', fromMa: 372, toMa: null, importance: 3, category: 'life' },
  { id: 'carboniferous', title: 'Carboniferous coal swamps; peak atmospheric O₂', fromMa: 360, toMa: 300, importance: 3, category: 'climate' },
  { id: 'great-dying', title: 'The Great Dying — worst mass extinction', fromMa: 252, toMa: null, importance: 5, category: 'life' },
  { id: 'first-dinosaurs', title: 'First dinosaurs appear', fromMa: 231, toMa: null, importance: 3, category: 'life' },
  { id: 'first-mammals', title: 'First mammals appear', fromMa: 225, toMa: null, importance: 3, category: 'life' },
  { id: 'tj-extinction', title: 'Triassic–Jurassic extinction paves the way for dinosaurs', fromMa: 201, toMa: null, importance: 3, category: 'life' },
  { id: 'kg-impact', title: 'K–Pg asteroid impact ends the non-avian dinosaurs', fromMa: 66, toMa: null, importance: 5, category: 'geology' },
  { id: 'ice-ages', title: 'Quaternary ice ages begin', fromMa: 2.58, toMa: 0.0117, importance: 4, category: 'climate' },
  { id: 'homo-sapiens', title: 'Anatomically modern humans appear', fromMa: 0.3, toMa: null, importance: 5, category: 'life' },
  { id: 'lhm', title: 'Last Glacial Maximum — ice sheets at their greatest', fromMa: 0.0265, toMa: null, importance: 4, category: 'climate' },
  { id: 'toba', title: 'Toba supervolcano erupts', fromMa: 0.074, toMa: null, importance: 3, category: 'geology' },
  { id: 'youngers-dryas', title: 'Younger Dryas cold snap', fromMa: 0.0129, toMa: null, importance: 3, category: 'climate' },
  { id: 'neolithic', title: 'Neolithic Revolution — farming and first settlements', fromMa: 0.012, toMa: null, importance: 5, category: 'human' },
  { id: 'black-death', title: 'The Black Death sweeps through Eurasia', fromMa: 0.000679, toMa: null, importance: 4, category: 'human' },
  { id: 'year-1066', title: '1066 — Norman conquest of England', fromMa: 0.00096, toMa: null, importance: 3, category: 'human' },
  { id: 'industrial-rev', title: 'Industrial Revolution begins', fromMa: 0.000266, toMa: null, importance: 5, category: 'human' }
]
