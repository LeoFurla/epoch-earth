/**
 * SQLite schema (concept §7.2). Single `events` table on a named volume;
 * Drizzle keeps a one-line Postgres migration seam (decision #3).
 *
 * M3 ships no migration tooling: one hand-written DDL statement applied on
 * startup (idempotent).
 */
import { sqliteTable, text, real, integer } from 'drizzle-orm/sqlite-core'

export const eventsTable = sqliteTable('events', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  body: text('body'),
  fromMa: real('from_ma').notNull(),
  toMa: real('to_ma'),
  uncertaintyMa: real('uncertainty_ma'),
  importance: integer('importance').notNull().default(2),
  category: text('category').notNull(),
  lat: real('lat'),
  lon: real('lon'),
  sourceUrl: text('source_url'),
  license: text('license'),
  userSubmitted: integer('user_submitted', { mode: 'boolean' }).notNull().default(false),
  email: text('email'), // nullable — v1 collects nothing (open #23), never displayed
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
  deletedAt: integer('deleted_at', { mode: 'timestamp' })
})

export type EventRow = typeof eventsTable.$inferSelect

export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS events (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  body TEXT,
  from_ma REAL NOT NULL,
  to_ma REAL,
  uncertainty_ma REAL,
  importance INTEGER NOT NULL DEFAULT 2,
  category TEXT NOT NULL,
  lat REAL,
  lon REAL,
  source_url TEXT,
  license TEXT,
  user_submitted INTEGER NOT NULL DEFAULT 0,
  email TEXT,
  created_at INTEGER NOT NULL,
  deleted_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_events_from_ma ON events (from_ma);
`
