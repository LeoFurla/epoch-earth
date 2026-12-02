/**
 * The land-mask decision (V2.0a): a pure function so the rule that protects the
 * reconstructions is testable without a WebGL context.
 *
 * `uLand = 0` (draw the illustrative ocean world, not the daymap's continents)
 * only while ALL of these hold:
 *   • the age has no reconstruction (the caller's `gap` case) → oceanWorld
 *   • no baked keyframe is bound → a keyframe is the authority at its ages and
 *     masking it would erase the thing the app exists to show
 *   • no asset failure is on screen → the failure surface has its own look
 */
export interface LandMaskState {
  oceanWorld: boolean
  keyframeShown: boolean
  noData: boolean
}

/** 1 = draw the bound texture's land, 0 = draw the era ocean instead. */
export function landMaskFor(st: LandMaskState): 0 | 1 {
  return st.oceanWorld && !st.keyframeShown && !st.noData ? 0 : 1
}
