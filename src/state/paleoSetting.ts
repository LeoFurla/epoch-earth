/**
 * "Ancient geography" setting (V2.0a, concept §12 #1): the baked paleo
 * keyframe layer (M8d) as a user-facing setting, replacing the `?paleo=1`
 * dev flag. Persisted in localStorage like rotation/clouds.
 *
 * Default ON on every device class: a static keyframe is not an animation,
 * so there is no mobile default and no reduced-motion gate. A `?paleo=`
 * from a shared link pins the state for that page load only (same rule as
 * `?k=`) — it never rewrites the stored preference.
 */

const STORAGE_KEY = 'epoch-earth.paleo'

const PALEO_DEFAULT = true

/** Parse a stored/raw flag → boolean, or null when absent or invalid. */
export function parsePaleo(raw: string | null): boolean | null {
  if (raw === '1') return true
  if (raw === '0') return false
  return null
}

/** The stored setting, or the default when absent/invalid/unavailable. */
export function loadStoredPaleo(): boolean {
  try {
    return parsePaleo(localStorage.getItem(STORAGE_KEY)) ?? PALEO_DEFAULT
  } catch {
    return PALEO_DEFAULT // storage unavailable (e.g. privacy mode)
  }
}

export function saveStoredPaleo(on: boolean): void {
  try {
    localStorage.setItem(STORAGE_KEY, on ? '1' : '0')
  } catch {
    // storage unavailable — the setting still works for this page load
  }
}

/** Initial state for a page load: a valid `?paleo=1|0` wins, then the stored setting. */
export function initialPaleo(search: URLSearchParams | string): boolean {
  return parsePaleo(new URLSearchParams(search).get('paleo')) ?? loadStoredPaleo()
}
