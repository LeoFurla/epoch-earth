/**
 * Ambient rotation setting (M7): a user setting, separate from timeline
 * autoplay. Default ON for desktop/tablet and OFF for mobile (the width
 * check matches the CSS mobile breakpoint at 720 px), and OFF whenever the
 * OS requests reduced motion. A stored choice wins over the device default
 * from then on; it is persisted in localStorage.
 *
 * The device environment is passed in by the caller (App.svelte reads
 * matchMedia/window.innerWidth) so the defaults stay testable without a DOM.
 */

const STORAGE_KEY = 'epoch-earth.rotation'

/** Must match the CSS breakpoint that turns the panel into a bottom sheet. */
export const MOBILE_BREAKPOINT = 720

export interface DeviceEnv {
  /** Narrow screen (mobile layout) — rotation defaults off. */
  mobile: boolean
  /** prefers-reduced-motion: reduce — rotation defaults off. */
  reducedMotion: boolean
}

/** The media query for the mobile device class (matches the CSS breakpoint). */
export function mobileQuery(): MediaQueryList {
  return window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT}px)`)
}

/** Parse a stored/raw flag → boolean, or null when absent or invalid. */
export function parseRotation(raw: string | null): boolean | null {
  if (raw === '1') return true
  if (raw === '0') return false
  return null
}

/** The device-class default: on for desktop/tablet, off for mobile and for
 * reduced motion (a reduced-motion system must not get an animation on). */
export function defaultRotation(env: DeviceEnv): boolean {
  return !env.reducedMotion && !env.mobile
}

/** The stored setting, or the device default when absent/invalid/unavailable. */
export function loadStoredRotation(env: DeviceEnv): boolean {
  try {
    return parseRotation(localStorage.getItem(STORAGE_KEY)) ?? defaultRotation(env)
  } catch {
    return defaultRotation(env) // storage unavailable (e.g. privacy mode)
  }
}

export function saveStoredRotation(on: boolean): void {
  try {
    localStorage.setItem(STORAGE_KEY, on ? '1' : '0')
  } catch {
    // storage unavailable — the setting still works for this page load
  }
}

/**
 * Is the rotation control adjustable? Off while the OS requests reduced
 * motion — the app must not animate against that preference.
 */
export function rotationAdjustable(env: DeviceEnv): boolean {
  return !env.reducedMotion
}
