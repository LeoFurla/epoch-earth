/**
 * Keyframe selection (M8, concept §5/§7.5; V2.0a rules).
 *
 * Snapshot keyframes are the V2.0 default: an age picks the reconstruction
 * whose [toMa, fromMa] span covers it. What an uncovered age shows is decided
 * by the caller (App.svelte) against the three-case rule:
 *   • inside the coverage, texture present → the keyframe
 *   • inside the coverage, texture missing → an explicit blank globe (a
 *     bake/asset failure must look like a failure)
 *   • outside the claimed range → no land is drawn at all: the illustrative
 *     ocean world (era sea palette), labelled as such (a documented gap)
 * No crossfade between two keyframes: that is how a globe ends up showing two
 * continents at once.
 */

export interface PaleoSpan {
  id: string
  /** Older bound (larger Ma). */
  fromMa: number
  /** Younger bound (smaller Ma). */
  toMa: number
}

/** The reconstruction covering `ma`, or null when nothing covers it. */
export function selectFrame<T extends PaleoSpan>(frames: T[], ma: number): T | null {
  let best: T | null = null
  let bestDistance = Number.POSITIVE_INFINITY
  for (const f of frames) {
    if (ma > f.fromMa || ma < f.toMa) continue
    // Inside several spans (overlapping layers), take the one whose centre is
    // closest to the requested age.
    const centre = (f.fromMa + f.toMa) / 2
    const distance = Math.abs(centre - ma)
    if (distance < bestDistance) {
      best = f
      bestDistance = distance
    }
  }
  return best
}

/** Human-readable "no reconstruction here" reason for the UI. */
export function coverageNote<T extends PaleoSpan>(frames: T[], ma: number): string | null {
  if (frames.length === 0) return null
  const covered = frames.some((f) => ma <= f.fromMa && ma >= f.toMa)
  if (covered) return null
  const oldest = Math.max(...frames.map((f) => f.fromMa))
  const youngest = Math.min(...frames.map((f) => f.toMa))
  if (ma > oldest) return `Reconstructions exist back to ~${Math.round(oldest)} Ma`
  return `Reconstructions exist down to ~${Math.round(youngest)} Ma`
}

/**
 * The V2.0 three-case rule, as data (V2.0a). Keeping it here rather than
 * inline in the component is what makes it testable — the shipped set only
 * ever produces `frame` and `gap`, so the `failed` case needs a synthetic
 * plan/asset mismatch to be exercised at all.
 */
export type PaleoVisualState<TSpan extends PaleoSpan, TAsset extends PaleoSpan> =
  | { kind: 'frame'; asset: TAsset }
  /** Planned at this age, but its baked texture did not resolve. */
  | { kind: 'failed'; span: TSpan }
  /** Outside the claimed range: a documented gap, not a failure. */
  | { kind: 'gap' }

/**
 * Which of the three cases an age falls in. Selection runs against the full
 * plan (`keyframes.generated.ts`), while the assets are the entries whose
 * texture actually resolved: a planned frame with no asset is `failed`, never
 * a silent fall back to modern geography.
 */
export function paleoVisualState<TSpan extends PaleoSpan, TAsset extends PaleoSpan>(
  plan: TSpan[],
  assets: TAsset[],
  ma: number
): PaleoVisualState<TSpan, TAsset> {
  const span = selectFrame(plan, ma)
  if (span === null) return { kind: 'gap' }
  const asset = assets.find((a) => a.id === span.id)
  return asset !== undefined ? { kind: 'frame', asset } : { kind: 'failed', span }
}
