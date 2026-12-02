/**
 * Keyframe selection (M8 prototype, concept §5/§7.5).
 *
 * Snapshot keyframes are the V2.0 default: an age picks the reconstruction
 * whose [toMa, fromMa] span covers it, and ages with no coverage get an
 * explicit "no reconstruction" state — never a silent fall back to modern
 * geography. No crossfade between two keyframes: that is how a globe ends up
 * showing two continents at once.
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
