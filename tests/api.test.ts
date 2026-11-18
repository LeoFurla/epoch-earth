/**
 * Client-side API access (src/data/api.ts): the error paths that the
 * server tests cannot exercise — especially the rate limiter's non-JSON
 * 429, which used to wedge the submit form (M5 fix).
 */
import { describe, expect, it, vi, afterEach } from 'vitest'
import { fetchEvents, submitEvent } from '../src/data/api.ts'

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' }
  })

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('submitEvent', () => {
  it('surfaces the server error message on a JSON 400', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json(400, { error: 'day 30 does not exist in month 2' })))
    const res = await submitEvent({ title: 'x', value: 30, unit: 'CE-BCE', era: 'CE', month: 2, day: 30 })
    expect(res.ok).toBe(false)
    expect(res.message).toBe('day 30 does not exist in month 2')
  })

  it('does not throw on a non-JSON rate-limit 429', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('Rate limit - request limit exceeded', { status: 429 }))
    )
    const res = await submitEvent({ title: 'x', value: 66, unit: 'Ma' })
    expect(res.ok).toBe(false)
    expect(res.message).toBe('Too many submissions — please wait a minute.')
  })

  it('falls back to a status message on other non-JSON errors', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('boom', { status: 500 })))
    const res = await submitEvent({ title: 'x', value: 66, unit: 'Ma' })
    expect(res.ok).toBe(false)
    expect(res.message).toBe('submission failed (500)')
  })

  it('reports success on 201', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json(201, { id: 'usr-x', title: 'x' })))
    expect((await submitEvent({ title: 'x', value: 66, unit: 'Ma' })).ok).toBe(true)
  })
})

describe('fetchEvents', () => {
  it('throws a readable error on failure', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('nope', { status: 500 })))
    await expect(fetchEvents()).rejects.toThrow('could not load events (500)')
  })

  it('returns the parsed events on 200', async () => {
    const events = [{ id: 'earth-formation', title: 'Earth', fromMa: 4540, toMa: null }]
    vi.stubGlobal('fetch', vi.fn(async () => json(200, events)))
    expect(await fetchEvents()).toEqual(events)
  })
})
