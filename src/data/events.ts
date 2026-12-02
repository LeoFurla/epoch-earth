/**
 * Event model (concept §7.2). fromMa = older bound, toMa = younger bound
 * (null = point event). Ages in Ma before present.
 *
 * Client side: this is the shape of `GET /api/events` (no email, ever).
 * Curated (seed) events carry body/sourceUrl/license for the M6 detail
 * view; user submissions have nulls for all three.
 */
export type EventCategory = 'geology' | 'life' | 'climate' | 'human' | 'user'

export interface EpochEvent {
  id: string
  title: string
  body: string | null // curated description; user events have none
  sourceUrl: string | null // curated source; user events have none
  license: string | null // license of the source material
  fromMa: number // older bound
  toMa: number | null // younger bound; null = point event
  uncertaintyMa: number | null // ± in Ma (user events: from what was typed; curated: publication tolerance)
  /** Modern coordinates of the event's place (curated, M8a); null = no anchor.
   *  Present-day position of the feature, not its paleolocation — V2.1 event
   *  focus is where these become useful. */
  lat: number | null
  lon: number | null
  importance: 1 | 2 | 3 | 4 | 5
  category: EventCategory
  userSubmitted: boolean
}
