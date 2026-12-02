/**
 * Keyframe plan for the shipped paleogeography asset set (M8d).
 *
 * Ages are ICS 2023 boundary ages (the same divisions the slider ticks use)
 * plus a few event anchors where geography itself is the event — Pangaea
 * assembly and breakup, the South Atlantic rifting onset, the Snowball
 * boundaries, Rodinia assembly and breakup, Deccan volcanism. That is the
 * selection rule from `ideas/earth/FEATURES/m8-paleo-sources.md`: bake where
 * the geography changes, not on an even grid.
 *
 * Spans are derived, not chosen: each keyframe's [fromMa, toMa] runs to the
 * midpoint with its neighbouring keyframe ages, clamped at the model's
 * published coverage (1800–0 Ma). Contiguous, non-overlapping, no crossfade
 * between two keyframes.
 *
 * One model family for the whole set (decision 2026-12-02, option A):
 * **CAO2024** (Cao et al. 2024, CC BY 4.0), which the GPlates Web Service
 * serves from 1800 Ma to today. Measured against the M8c prototype's model:
 * at 150 and 300 Ma the baked land masks are **pixel-identical** to
 * MERDITH2021 (0.0 % differing pixels), 1.2 % at 540 Ma — so switching to
 * CAO2024 keeps the already-shipped 150 Ma look while extending coverage to
 * 1.8 Ga without a second reference frame. MULLER2022, by contrast, differs by
 * 21–31 % of the map and is not used.
 *
 * Band note that must survive on screen: below ~540 Ma the model's
 * "coastlines" are **continental-crust reconstructions, not coastlines** —
 * that is why the set has two layers with different labels, resolutions and
 * confidence. Measured from the bakes: the crust band covers 7–17.6 % of the
 * surface and at 1800 Ma it reads as scattered blocks with gaps between them
 * rather than one merged Nuna (the model draws crust where it has data), which
 * is exactly what the crust label and its limitations say on screen.
 */

export interface KeyframeSpec {
  /** Age of the reconstruction, in Ma. */
  ma: number
  /** What fixes this age: an ICS boundary name or an event anchor. */
  anchor: string
}

export interface KeyframeBand {
  /** Manifest layer for this band. */
  layer: 'coastlines' | 'crust'
  /** Plate model served by the GPlates Web Service. */
  model: string
  /** Texture width (height is always width / 2). */
  width: number
  /**
   * The **model's** published coverage, shared by every band: no keyframe may
   * claim an age outside it. `planKeyframes` refuses ages outside these bounds.
   * (CAO2024 serves ages past 1800 Ma on the web service, but that is
   * extrapolation beyond the published model and is not baked or claimed.)
   */
  modelCoverageFromMa: number
  modelCoverageToMa: number
  specs: KeyframeSpec[]
}

const KEYFRAME_BANDS: KeyframeBand[] = [
  {
    layer: 'crust',
    model: 'CAO2024',
    width: 1024,
    modelCoverageFromMa: 1800,
    modelCoverageToMa: 0,
    specs: [
      { ma: 1800, anchor: 'Statherian base — Nuna/Columbia assembled' },
      { ma: 1600, anchor: 'Calymmian base' },
      { ma: 1400, anchor: 'Ectasian base' },
      { ma: 1200, anchor: 'Stenian base' },
      { ma: 1000, anchor: 'Tonian base — Rodinia assembling' },
      { ma: 900, anchor: 'Rodinia assembled' },
      { ma: 800, anchor: 'Rodinia breakup begins' },
      { ma: 720, anchor: 'Cryogenian base — Sturtian glaciation' },
      { ma: 635, anchor: 'Ediacaran base — Marinoan termination' },
      { ma: 590, anchor: 'Avalonia rifting away from Gondwana' }
    ]
  },
  {
    layer: 'coastlines',
    model: 'CAO2024',
    width: 2048,
    modelCoverageFromMa: 1800,
    modelCoverageToMa: 0,
    specs: [
      { ma: 538.8, anchor: 'Cambrian base' },
      { ma: 509, anchor: 'Furongian base' },
      { ma: 485.4, anchor: 'Ordovician base' },
      { ma: 470, anchor: 'Middle Ordovician base' },
      { ma: 458.4, anchor: 'Late Ordovician base — Hirnantian icehouses' },
      { ma: 443.8, anchor: 'Silurian base' },
      { ma: 419.2, anchor: 'Devonian base' },
      { ma: 393.3, anchor: 'Middle Devonian base' },
      { ma: 382.7, anchor: 'Late Devonian base' },
      { ma: 358.9, anchor: 'Carboniferous base' },
      { ma: 330.9, anchor: 'Late Mississippian base — Pangaea assembling' },
      { ma: 307, anchor: 'Late Pennsylvanian base — Karoo ice on Gondwana' },
      { ma: 298.9, anchor: 'Permian base' },
      { ma: 273.01, anchor: 'Guadalupian base — Pangaea merged' },
      { ma: 259.51, anchor: 'Lopingian base' },
      { ma: 251.902, anchor: 'Triassic base — end-Permian extinction' },
      { ma: 237, anchor: 'Late Triassic base' },
      { ma: 201.4, anchor: 'Jurassic base — end-Triassic, Central Atlantic opening' },
      { ma: 174.7, anchor: 'Middle Jurassic base' },
      { ma: 161.5, anchor: 'Late Jurassic base' },
      { ma: 145, anchor: 'Cretaceous base' },
      { ma: 130, anchor: 'South Atlantic rifting onset' },
      { ma: 113, anchor: 'Albian base' },
      { ma: 100.5, anchor: 'Late Cretaceous base — Cenomanian hothouse' },
      { ma: 89.8, anchor: 'Coniacian base' },
      { ma: 72, anchor: 'Deccan volcanism begins' },
      { ma: 66, anchor: 'Paleogene base — end-Cretaceous' },
      { ma: 56, anchor: 'Paleocene/Eocene boundary' },
      { ma: 33.9, anchor: 'Eocene/Oligocene boundary' },
      { ma: 23.03, anchor: 'Miocene base' },
      { ma: 5.333, anchor: 'Pliocene base' },
      { ma: 2.58, anchor: 'Quaternary base' }
    ]
  }
]

/** Stable manifest/file id for a keyframe, e.g. `coastlines-150ma-cao2024`. */
export function keyframeId(layer: string, ma: number, model: string): string {
  return `${layer}-${Math.round(ma)}ma-${model.toLowerCase()}`
}

/**
 * The data contract of the generated keyframe table: one list drives the
 * emitted interface, the emitted rows (`bake-paleo-set.ts`) and the test that
 * the shipped table really has these fields. A plan field cannot reach the
 * assets but not the manifest.
 */
export interface KeyframeFieldDef {
  name: string
  type: string
  note?: string
}

export const KEYFRAME_FIELDS: KeyframeFieldDef[] = [
  { name: 'id', type: 'string' },
  { name: 'layer', type: "'coastlines' | 'crust'" },
  { name: 'ma', type: 'number' },
  { name: 'anchor', type: 'string', note: 'What fixes this age: an ICS boundary or an event anchor.' },
  { name: 'fromMa', type: 'number' },
  { name: 'toMa', type: 'number' },
  { name: 'width', type: 'number' },
  { name: 'landPct', type: 'number' },
  { name: 'polygons', type: 'number' },
  { name: 'focusLon', type: 'number' },
  { name: 'sourceBytes', type: 'number' },
  { name: 'assetBytes', type: 'number' }
]

/**
 * Header of the generated keyframe table, emitted verbatim by the baker. It
 * lives here (not in the baker) so a test can assert the shipped table's text
 * is exactly what the generator produces — a hand-edited asset table fails.
 */
export function generatedTableHeader(): string {
  const fields = KEYFRAME_FIELDS.map(
    (f) => (f.note ? `  /** ${f.note} */\n  ${f.name}: ${f.type}` : `  ${f.name}: ${f.type}`)
  ).join('\n')
  return `/**
 * GENERATED by \`node tools/bake-paleo-set.ts\` — do not edit by hand.
 *
 * Baking is reproducible: the ages, model and resolutions come from
 * \`tools/paleo-keyframe-plan.ts\`; the coastlines come from the GPlates Web
 * Service (/reconstruct/coastlines/?time=<ma>&model=<model>&wrap=true), a
 * prototyping tool the shipped app never calls. Land fractions below are
 * measured from the baked mask, not asserted, and are the per-frame sanity
 * check (measured: crust 7–17.6 %, Phanerozoic coastlines 22.1–33.6 %).
 */

export interface GeneratedKeyframe {
${fields}
}

export const GENERATED_KEYFRAMES: GeneratedKeyframe[] = [
`
}

export interface PlannedKeyframe {
  id: string
  layer: 'coastlines' | 'crust'
  model: string
  ma: number
  anchor: string
  fromMa: number
  toMa: number
  width: number
}

/**
 * Spans derived from neighbouring keyframe ages: each frame owns the age range
 * up to the midpoint with the next frame, clamped at the model's published
 * coverage. Contiguous by construction, never overlapping, never crossfading.
 * The end frames reach the coverage bounds exactly.
 */
export function planKeyframes(): PlannedKeyframe[] {
  const flat = KEYFRAME_BANDS.flatMap((band) =>
    band.specs.map((s) => ({ ...s, layer: band.layer, model: band.model, width: band.width }))
  ).sort((a, b) => b.ma - a.ma)

  for (const band of KEYFRAME_BANDS) {
    for (const s of band.specs) {
      if (s.ma > band.modelCoverageFromMa || s.ma < band.modelCoverageToMa) {
        throw new Error(
          `${band.layer} keyframe at ${s.ma} Ma is outside the ${band.model} published coverage ${band.modelCoverageFromMa}–${band.modelCoverageToMa} Ma`
        )
      }
    }
  }

  const oldest = Math.max(...KEYFRAME_BANDS.map((b) => b.modelCoverageFromMa))
  const youngest = Math.min(...KEYFRAME_BANDS.map((b) => b.modelCoverageToMa))

  return flat.map((f, i) => ({
    id: keyframeId(f.layer, f.ma, f.model),
    layer: f.layer,
    model: f.model,
    ma: f.ma,
    anchor: f.anchor,
    fromMa: i === 0 ? oldest : (flat[i - 1].ma + f.ma) / 2,
    toMa: i === flat.length - 1 ? youngest : (flat[i + 1].ma + f.ma) / 2,
    width: f.width
  }))
}
