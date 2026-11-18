/**
 * Client-side API access (concept §7.5). The panel fetches once on load, then
 * does all lookups client-side (decision #4) — no request per slider tick.
 */
import type { EpochEvent } from './events'
import type { AgeUnit, CalendarEra } from '../time/age'

export interface SubmitInput {
  title: string
  value: number
  unit: AgeUnit
  era?: CalendarEra // required when unit === 'CE-BCE'
  month?: number // 1–12, CE-BCE only
  day?: number // 1–31, CE-BCE only
}

export interface SubmitResult {
  ok: boolean
  message: string
}

export async function fetchEvents(): Promise<EpochEvent[]> {
  const res = await fetch('/api/events')
  if (!res.ok) throw new Error(`could not load events (${res.status})`)
  return (await res.json()) as EpochEvent[]
}

export async function submitEvent(input: SubmitInput): Promise<SubmitResult> {
  const res = await fetch('/api/events', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(input)
  })
  // The rate limiter's 429 has a non-JSON body — a bare res.json() would
  // throw and wedge the submit form (M5 fix).
  let serverError: string | undefined
  try {
    serverError = ((await res.json()) as { error?: string }).error
  } catch {
    // non-JSON error body (e.g. rate-limit 429)
  }
  if (!res.ok) {
    return {
      ok: false,
      message:
        serverError ??
        (res.status === 429
          ? 'Too many submissions — please wait a minute.'
          : `submission failed (${res.status})`)
    }
  }
  return { ok: true, message: 'Added to the timeline.' }
}
