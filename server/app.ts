/**
 * Fastify app factory: SQLite (Drizzle + better-sqlite3) events, curated seed
 * upsert on startup, and the /api routes (concept §7.5).
 *
 * Hardening floor (doubles as the v2 public-release baseline):
 * - request body size limit
 * - @fastify/rate-limit with proxy-trust (keys on the real client IP)
 * - zod validation on POST
 * - user text only ever leaves the API as a plain string (rendered as text
 *   client-side, never {@html})
 */
import { mkdirSync, readFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { randomUUID } from 'node:crypto'
import Fastify, { type FastifyInstance } from 'fastify'
import fastifyStatic from '@fastify/static'
import fastifyRateLimit from '@fastify/rate-limit'
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { desc, eq, isNull } from 'drizzle-orm'
import { z } from 'zod'
import { eventsTable, SCHEMA_SQL } from './schema.ts'
import { ageToMa, ageUncertaintyMa } from '../src/time/age.ts'
import { T0_MA } from '../src/time/mapping.ts'

export interface BuildOptions {
  /** SQLite file path (default: $DB_PATH, else repo-local data/epoch-earth.db) */
  dbPath?: string
  /** Seed JSON path (default: server/data/seed-events.json) */
  seedPath?: string
  logger?: boolean
  distDir?: string
}

interface SeedEvent {
  id: string
  title: string
  body: string
  fromMa: number
  toMa: number | null
  /** Publication tolerance in Ma for the ages (M8a); absent = none stated. */
  uncertaintyMa?: number | null
  importance: number
  category: string
  /** Modern coordinates of the event's place (M8a). Absent = no anchor. */
  lat?: number | null
  lon?: number | null
  sourceUrl: string
  license: string
}

export async function buildApp(opts: BuildOptions = {}): Promise<FastifyInstance> {
  const dbPath = opts.dbPath ?? process.env.DB_PATH ?? 'data/epoch-earth.db'
  const seedPath = opts.seedPath ?? new URL('./data/seed-events.json', import.meta.url).pathname
  const distDir = opts.distDir ?? process.env.DIST_DIR ?? new URL('../dist', import.meta.url).pathname
  const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as {
    version: string
  }

  // trustProxy stays OFF: the app is reached directly on the LAN, so
  // trusting X-Forwarded-For would let rate-limit buckets be spoofed.
  // Enable it (or an allowlist) if a proxy is introduced.
  const app = Fastify({ logger: opts.logger ?? false, bodyLimit: 8 * 1024 })

  const sqlite = openDatabase(dbPath, seedPath)
  const db = drizzle(sqlite)
  // close the DB handle with the app (tests, graceful shutdown)
  app.addHook('onClose', () => { sqlite.close() })

  await app.register(fastifyRateLimit, {
    global: true,
    max: 120,
    timeWindow: '1 minute'
  })

  await app.register(fastifyStatic, { root: distDir, index: ['index.html'] })

  app.get('/api/health', () => ({ status: 'ok', name: 'epoch-earth', version }))

  app.get('/api/events', () => {
    // Explicit response shape — email never leaves the API.
    const rows = db
      .select()
      .from(eventsTable)
      .where(isNull(eventsTable.deletedAt))
      .orderBy(desc(eventsTable.fromMa))
      .all()
    return rows.map((r) => ({
      id: r.id,
      title: r.title,
      // M6 event detail view: curated events carry description + source
      // metadata; user submissions have nulls for all three.
      body: r.body,
      sourceUrl: r.sourceUrl,
      license: r.license,
      fromMa: r.fromMa,
      toMa: r.toMa,
      uncertaintyMa: r.uncertaintyMa,
      lat: r.lat,
      lon: r.lon,
      importance: r.importance,
      category: r.category,
      userSubmitted: r.userSubmitted
    }))
  })

  const AgeInput = z.object({
    title: z.string().trim().min(1).max(50),
    value: z.number().finite().positive(),
    unit: z.enum(['Ga', 'Ma', 'ka', 'yrs BP', 'CE-BCE']),
    era: z.enum(['CE', 'BCE']).optional(),
    month: z.number().int().min(1).max(12).optional(),
    day: z.number().int().min(1).max(31).optional()
  })

  app.post(
    '/api/events',
    { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } },
    async (req, reply) => {
      const parsed = AgeInput.safeParse(req.body)
      if (!parsed.success) {
        return reply.status(400).send({ error: parsed.error.issues[0]?.message ?? 'invalid request' })
      }
      const { title, value, unit, era, month, day } = parsed.data
      if (unit === 'CE-BCE' && era === undefined) {
        return reply.status(400).send({ error: 'era (CE or BCE) is required for CE-BCE' })
      }
      if ((month !== undefined || day !== undefined) && unit !== 'CE-BCE') {
        return reply.status(400).send({ error: 'month and day are only valid for CE-BCE' })
      }
      // The calendar day must exist in the given month (Feb 30 etc.).
      // Proleptic Gregorian leap rules on the absolute year — fine for v1,
      // where BCE calendar dates are already approximate.
      if (unit === 'CE-BCE' && month !== undefined && day !== undefined && day > daysInMonth(month, value)) {
        return reply.status(400).send({ error: `day ${day} does not exist in month ${month}` })
      }
      const presentYear = new Date().getFullYear()
      const ma = ageToMa(value, unit, era ?? 'CE', presentYear)
      if (ma < 0) return reply.status(400).send({ error: 'date is in the future' })
      if (ma > T0_MA) return reply.status(400).send({ error: `age is older than the timeline limit (${T0_MA} Ma)` })

      // User events: point event, default importance 2 (decision #21),
      // uncertainty derived from what was typed (§7.4).
      const event = {
        id: `usr-${randomUUID()}`,
        title,
        fromMa: ma,
        toMa: null,
        uncertaintyMa: ageUncertaintyMa(value, unit, month, day),
        importance: 2,
        category: 'user' as const,
        userSubmitted: true,
        createdAt: new Date()
      }
      db.insert(eventsTable)
        .values({ ...event, body: null, lat: null, lon: null, sourceUrl: null, license: null, email: null, deletedAt: null })
        .run()
      return reply.status(201).send({
        id: event.id,
        title: event.title,
        fromMa: event.fromMa,
        toMa: event.toMa,
        uncertaintyMa: event.uncertaintyMa,
        importance: event.importance,
        category: event.category,
        userSubmitted: event.userSubmitted
      })
    }
  )

  app.delete(
    '/api/events/:id',
    { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } },
    async (req, reply) => {
      const { id } = req.params as { id: string }
      const row = db.select().from(eventsTable).where(eq(eventsTable.id, id)).get()
      // v1: only user-submitted events are deletable (decision #14); curated
      // content changes only through the repo.
      if (!row || row.deletedAt !== null || !row.userSubmitted) {
        return reply.status(404).send({ error: 'only user-submitted events can be deleted' })
      }
      db.update(eventsTable).set({ deletedAt: new Date() }).where(eq(eventsTable.id, id)).run()
      return { ok: true }
    }
  )

  // API 404s stay JSON; anything else falls back to the SPA entry page.
  app.setNotFoundHandler((req, reply) => {
    if (req.raw.url?.startsWith('/api/')) {
      return reply.status(404).send({ error: 'not found' })
    }
    return reply.sendFile('index.html')
  })

  return app
}

/** Days in the given month of the given (absolute) year, proleptic Gregorian. */
export function daysInMonth(month: number, year: number): number {
  const y = Math.trunc(Math.abs(year))
  const leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0
  return [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1]
}

function openDatabase(dbPath: string, seedPath: string): Database.Database {
  mkdirSync(dirname(dbPath), { recursive: true })
  const sqlite = new Database(dbPath)
  sqlite.exec('PRAGMA journal_mode = WAL')
  sqlite.exec(SCHEMA_SQL)
  upsertSeeds(sqlite, seedPath)
  return sqlite
}

/**
 * Repo-versioned curated seeds (concept §7.4). Upsert by stable id;
 * soft-deleted rows are never resurrected (WHERE deleted_at IS NULL).
 */
function upsertSeeds(db: Database.Database, seedPath: string): void {
  const seeds = JSON.parse(readFileSync(seedPath, 'utf8')) as SeedEvent[]
  const stmt = db.prepare(
    `INSERT INTO events
       (id, title, body, from_ma, to_ma, uncertainty_ma, lat, lon, importance, category, source_url, license, user_submitted, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0)
     ON CONFLICT (id) DO UPDATE SET
       title = excluded.title,
       body = excluded.body,
       from_ma = excluded.from_ma,
       to_ma = excluded.to_ma,
       uncertainty_ma = excluded.uncertainty_ma,
       lat = excluded.lat,
       lon = excluded.lon,
       importance = excluded.importance,
       category = excluded.category,
       source_url = excluded.source_url,
       license = excluded.license
     WHERE events.deleted_at IS NULL`
  )
  const upsertAll = db.transaction((rows: SeedEvent[]) => {
    for (const r of rows) {
      stmt.run(
        r.id,
        r.title,
        r.body,
        r.fromMa,
        r.toMa,
        r.uncertaintyMa ?? null,
        r.lat ?? null,
        r.lon ?? null,
        r.importance,
        r.category,
        r.sourceUrl,
        r.license
      )
    }
  })
  upsertAll(seeds)
}
