/**
 * Scale-exponent (k) user setting (M6): presets 3/4/5, default 3, persisted
 * in localStorage. A `?k=` URL parameter overrides the stored setting for
 * that page load only (shareable URLs carry it) — it never rewrites the
 * stored preference.
 */

import { K_DEFAULT, K_PRESETS, type ScaleK } from '../time/mapping'

const STORAGE_KEY = 'epoch-earth.scale-k'

/** Parse a raw k value (URL parameter or localStorage) → preset, or null. */
export function parseK(raw: string | null): ScaleK | null {
  if (raw === null) return null
  const n = Number(raw)
  return (K_PRESETS as readonly number[]).includes(n) ? (n as ScaleK) : null
}

/** The stored preset, or the default when absent/invalid/unavailable. */
export function loadStoredK(): ScaleK {
  try {
    return parseK(localStorage.getItem(STORAGE_KEY)) ?? K_DEFAULT
  } catch {
    return K_DEFAULT // storage unavailable (e.g. privacy mode)
  }
}

export function saveStoredK(k: ScaleK): void {
  try {
    localStorage.setItem(STORAGE_KEY, String(k))
  } catch {
    // storage unavailable — the setting still works for this page load
  }
}

/** Initial k for a page load: `?k=` wins, then the stored setting. */
export function initialK(search: URLSearchParams | string): ScaleK {
  return parseK(new URLSearchParams(search).get('k')) ?? loadStoredK()
}
