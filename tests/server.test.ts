import { describe, expect, it, beforeAll, afterAll } from 'vitest'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { FastifyInstance } from 'fastify'
import { buildApp } from '../server/app.ts'

const dir = mkdtempSync(join(tmpdir(), 'epoch-earth-test-'))
const NOW = new Date().getFullYear()

let app: FastifyInstance

beforeAll(async () => {
  app = await buildApp({ dbPath: join(dir, 'test.db'), logger: false })
  await app.ready()
})

afterAll(async () => {
  await app.close()
})

const getEvents = () => app.inject({ method: 'GET', url: '/api/events' })

describe('GET /api/events', () => {
  it('returns the seeded events with the explicit shape (no email)', async () => {
    const res = await getEvents()
    expect(res.statusCode).toBe(200)
    const events = JSON.parse(res.payload)
    expect(events.length).toBeGreaterThanOrEqual(50)
    const earth = events.find((e: { id: string }) => e.id === 'earth-formation')
    expect(earth).toMatchObject({
      id: 'earth-formation',
      title: 'Earth forms from the solar nebula',
      fromMa: 4540,
      toMa: null,
      importance: 5,
      category: 'geology',
      userSubmitted: false
    })
    for (const e of events) {
      expect(e).not.toHaveProperty('email')
    }
  })

  it('seeds carry description + source for the detail view (M6)', async () => {
    const events = JSON.parse((await getEvents()).payload)
    for (const e of events.filter((e: { userSubmitted: boolean }) => !e.userSubmitted)) {
      expect(e.body.length).toBeGreaterThan(0)
      expect(e.sourceUrl.startsWith('http')).toBe(true)
      expect(e.license.length).toBeGreaterThan(0)
    }
  })

  it('returns events in a stable chronological order (oldest first)', async () => {
    const events = JSON.parse((await getEvents()).payload)
    for (let i = 1; i < events.length; i++) {
      expect(events[i - 1].fromMa).toBeGreaterThanOrEqual(events[i].fromMa)
    }
  })

  // M8a: curated events carry a present-day coordinate anchor and a
  // publication uncertainty; user submissions have neither.
  it('serves curated coordinates and uncertainty without exposing email', async () => {
    const events = JSON.parse((await getEvents()).payload)
    const traps = events.find((e: { id: string }) => e.id === 'siberian-traps')
    expect(traps.lat).toBeCloseTo(69.3, 1)
    expect(traps.lon).toBeCloseTo(88.1, 1)
    expect(traps.uncertaintyMa).toBeCloseTo(2, 6)
    const rangeEvent = events.find((e: { id: string }) => e.id === 'rodinia-breakup')
    expect(rangeEvent.toMa).toBeGreaterThan(0)
    expect(rangeEvent.toMa).toBeLessThan(rangeEvent.fromMa)
    for (const e of events) {
      expect(e).not.toHaveProperty('email')
      expect(typeof e.lat === 'number' || e.lat === null).toBe(true)
      expect(typeof e.lon === 'number' || e.lon === null).toBe(true)
    }
  })
})

describe('POST /api/events', () => {
  const JSON_HEADERS = { 'content-type': 'application/json' }

  const post = (body: unknown) =>
    app.inject({ method: 'POST', url: '/api/events', payload: JSON.stringify(body), headers: JSON_HEADERS })

  it('accepts a valid submission and converts the age', async () => {
    const res = await post({ title: 'Test event', value: 3.2, unit: 'Ga' })
    expect(res.statusCode).toBe(201)
    const body = JSON.parse(res.payload)
    expect(body.title).toBe('Test event')
    expect(body.fromMa).toBeCloseTo(3200, 9)
    expect(body.toMa).toBeNull()
    expect(body.uncertaintyMa).toBeCloseTo(50, 9)
    expect(body.importance).toBe(2)
    expect(body.category).toBe('user')
    expect(body.userSubmitted).toBe(true)

    const list = JSON.parse((await getEvents()).payload)
    const user = list.find((e: { id: string }) => e.id === body.id)
    expect(user).toBeDefined()
    // User submissions have no curated metadata (M6 detail view).
    expect(user.body).toBeNull()
    expect(user.sourceUrl).toBeNull()
    expect(user.license).toBeNull()
  })

  it('converts CE-BCE with era and month/day', async () => {
    const res = await post({ title: 'A feast in 1066', value: 1066, unit: 'CE-BCE', era: 'CE', month: 10, day: 14 })
    expect(res.statusCode).toBe(201)
    const body = JSON.parse(res.payload)
    expect(body.fromMa).toBeCloseTo((NOW - 1066) / 1e6, 9)
    expect(body.uncertaintyMa).toBeCloseTo(0.5 / 365.25 / 1e6, 12)
  })

  it('rejects titles over 50 characters', async () => {
    const res = await post({ title: 'x'.repeat(51), value: 66, unit: 'Ma' })
    expect(res.statusCode).toBe(400)
  })

  it('rejects CE-BCE without an era', async () => {
    const res = await post({ title: 'No era', value: 1066, unit: 'CE-BCE' })
    expect(res.statusCode).toBe(400)
  })

  it('rejects month/day outside CE-BCE', async () => {
    const res = await post({ title: 'Bad month', value: 66, unit: 'Ma', month: 5 })
    expect(res.statusCode).toBe(400)
  })

  it('rejects dates in the future and beyond the timeline limit', async () => {
    expect((await post({ title: 'Future', value: NOW + 1, unit: 'CE-BCE', era: 'CE' })).statusCode).toBe(400)
    expect((await post({ title: 'Too old', value: 5, unit: 'Ga' })).statusCode).toBe(400)
    expect((await post({ title: 'Nothing', value: 0, unit: 'Ma' })).statusCode).toBe(400)
  })

  it('rejects impossible calendar days (e.g. Feb 30)', async () => {
    const res = await post({ title: 'Feb 30', value: 1066, unit: 'CE-BCE', era: 'CE', month: 2, day: 30 })
    expect(res.statusCode).toBe(400)
    expect(JSON.parse(res.payload).error).toBe('day 30 does not exist in month 2')
  })
})

describe('seed upsert (concept §7.4)', () => {
  it('does not resurrect soft-deleted rows on restart', async () => {
    const Database = (await import('better-sqlite3')).default
    const db = new Database(join(dir, 'test.db'))
    db.prepare("UPDATE events SET deleted_at = 1 WHERE id = 'cambrian'").run()
    db.close()

    // Restart: the seed upsert re-runs against the same file.
    const app2 = await buildApp({ dbPath: join(dir, 'test.db'), logger: false })
    await app2.ready()
    const events = JSON.parse((await app2.inject({ method: 'GET', url: '/api/events' })).payload)
    expect(events.find((e: { id: string }) => e.id === 'cambrian')).toBeUndefined()
    // Untouched seeds are still served.
    expect(events.find((e: { id: string }) => e.id === 'earth-formation')).toBeDefined()
    await app2.close()
  })
})

describe('DELETE /api/events/:id', () => {
  it('soft-deletes user events; curated seeds are protected', async () => {
    const created = JSON.parse(
      (
        await app.inject({
          method: 'POST',
          url: '/api/events',
          payload: JSON.stringify({ title: 'Delete me', value: 66, unit: 'Ma' }),
          headers: { 'content-type': 'application/json' }
        })
      ).payload
    )
    expect((await app.inject({ method: 'DELETE', url: `/api/events/${created.id}` })).statusCode).toBe(200)
    const list = JSON.parse((await getEvents()).payload)
    expect(list.find((e: { id: string }) => e.id === created.id)).toBeUndefined()

    // Curated (seed) event: not deletable, and the row is untouched.
    expect((await app.inject({ method: 'DELETE', url: '/api/events/earth-formation' })).statusCode).toBe(404)
    expect((await app.inject({ method: 'DELETE', url: '/api/events/no-such-id' })).statusCode).toBe(404)
  })
})

describe('rate limiting', () => {
  // Runs last: the earlier POST tests have already consumed the 10/min
  // per-route budget, so every request in this burst must be rejected.
  it('rejects a POST burst with 429 once the limit is exhausted', async () => {
    for (let i = 0; i < 5; i++) {
      const res = await app.inject({
        method: 'POST',
        url: '/api/events',
        payload: JSON.stringify({ title: `Burst ${i}`, value: 66, unit: 'Ma' }),
        headers: { 'content-type': 'application/json' }
      })
      expect(res.statusCode).toBe(429)
    }
  })
})
