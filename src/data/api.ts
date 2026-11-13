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
  const body = (await res.json()) as { error?: string }
  if (!res.ok) return { ok: false, message: body.error ?? `submission failed (${res.status})` }
  return { ok: true, message: 'Added to the timeline.' }
}
