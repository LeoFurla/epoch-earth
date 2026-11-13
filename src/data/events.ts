/**
 * Event model (concept §7.2). fromMa = older bound, toMa = younger bound
 * (null = point event). Ages in Ma before present.
 *
 * Client side: this is the shape of `GET /api/events` (no email, no source
 * metadata — the server strips those on purpose).
 */
export type EventCategory = 'geology' | 'life' | 'climate' | 'human' | 'user'

export interface EpochEvent {
  id: string
  title: string
  fromMa: number // older bound
  toMa: number | null // younger bound; null = point event
  uncertaintyMa: number | null // ± in Ma, from what was typed
  importance: 1 | 2 | 3 | 4 | 5
  category: EventCategory
  userSubmitted: boolean
}
