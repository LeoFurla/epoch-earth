/**
 * Cloud layer setting: the ☁ toggle was a HUD-only toggle in M4 and kept its
 * state in memory. It now lives in the settings modal (M7), so it is
 * persisted in localStorage like the other settings. Era gating (the GOE
 * cloud fade-in) still applies on top of the user toggle.
 */

const STORAGE_KEY = 'epoch-earth.clouds'

const CLOUDS_DEFAULT = true

/** Parse a stored/raw flag → boolean, or null when absent or invalid. */
export function parseClouds(raw: string | null): boolean | null {
  if (raw === '1') return true
  if (raw === '0') return false
  return null
}

export function loadStoredClouds(): boolean {
  try {
    return parseClouds(localStorage.getItem(STORAGE_KEY)) ?? CLOUDS_DEFAULT
  } catch {
    return CLOUDS_DEFAULT // storage unavailable (e.g. privacy mode)
  }
}

export function saveStoredClouds(on: boolean): void {
  try {
    localStorage.setItem(STORAGE_KEY, on ? '1' : '0')
  } catch {
    // storage unavailable — the setting still works for this page load
  }
}
