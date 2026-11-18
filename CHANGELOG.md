# Changelog

All notable changes to Epoch Earth are documented here.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [0.2.0] - 2026-11-18

### Added

- M6 — shareable URLs, event detail view, k setting, UX/a11y pass.
  - **Shareable URLs**: the page URL now encodes the full view state —
    `?ma=<Ma>&k=<3|4|5>&cam=<x,y,z>&ev=<event id>`. Age is absolute (not
    slider position, which depends on k); camera and selected event are
    optional. Opening the link restores the same view, no account. The URL
    is kept in sync with `history.replaceState` (debounced 300 ms) while
    scrubbing, orbiting, changing k or selecting an event; malformed
    parameters are ignored safely.
  - **Event detail view**: clicking an event row expands it in place to
    show the description, ± uncertainty, license and a Source link (curated
    events), or a "user note" marker (submissions). The detail collapses
    automatically once the event leaves the panel (its time has passed,
    hysteresis elapsed — or it was crowded out by the 5-slot cap), and the
    `ev=` parameter leaves the URL with it. All 66 curated events
    now carry a 1–2 sentence factual description (Wikipedia, CC BY-SA 4.0);
    `GET /api/events` returns `body`/`sourceUrl`/`license` for them (nulls
    for user submissions).
  - **k setting**: the timeline scale exponent is a user setting — presets
    **3/4/5** as a segmented control in the HUD (default **4**), persisted
    in `localStorage`. Switching k keeps the displayed age pinned (the
    slider remaps). A valid `?k=` in a shared URL wins for that page load
    without rewriting the stored preference.
  - **Onboarding + accessibility**: one-time dismissible first-visit hint
    (auto-dismisses on the first timeline/globe/sheet interaction);
    `:focus-visible` outlines, `prefers-reduced-motion` support, `aria-expanded`
    on event rows, `Escape` collapses the mobile bottom sheet.

### Changed

- **Default k is 4** (was 3): the slider scale for first-time users gives
  more track to recent time. Existing `?k=4` comparison URLs now just set
  the k setting; the old "try k=4" HUD link is removed.
- `GET /api/events` responses include `body`, `sourceUrl` and `license`
  (still no email, ever).
- The "Modern geography — illustrative" HUD label got a background pill
  (the M5-flagged contrast issue over bright clouds is fixed properly).
- Event panel rows are now buttons (keyboard-operable detail toggle).

### Tests

- 12 → 14 test files, 72 → 87 tests: new `kSetting` (parse/store/initial,
  URL-over-wins) and `share/url` (encode/decode round-trips, clamping,
  malformed input) suites; mapping/step/panel tests extended to all three
  k presets; seed test asserts every event has a description; server test
  covers the new list fields (seed metadata, user nulls).

## [0.1.1] - 2026-11-18

### Fixed

- M5 stabilisation (repository audit found no P0/P1; the P2 list below
  lives in this entry — manual GitHub-issue tracking is paused for now):
  - **Submit form no longer wedges on rate-limit 429s**: the client survives
    non-JSON error bodies, shows a readable message, and the form stays
    usable.
  - **Impossible calendar dates rejected** (e.g. 30 Feb, 31 Apr, 29 Feb in
    non-leap years) via a `daysInMonth` helper on the server.
  - **Day-map texture disposed** in `GlobeScene.dispose()` — it was only
    reachable through `ShaderMaterial.uniforms` and never freed.
  - **`GET /api/events` returns a stable chronological order**
    (`ORDER BY from_ma DESC`).
  - **Mobile HUD contrast**: stronger text shadow on the "illustrative"
    label, which washed out over bright globe areas.
  - **Stale hysteresis events**: the panel now clears events that fell out of
    range MIN_DISPLAY_MS after the last slider input, instead of waiting for
    the next slider input.
- Version bump to 0.1.1.

### Added

- Regression tests:
  - seed-file invariants (unique ids, ordered ranges, ages within the
    timeline, source/license/category/importance on every event)
  - `daysInMonth` calendar helper (leap-year rules)
  - client `submitEvent`/`fetchEvents` error paths (JSON 400, non-JSON 429,
    other non-JSON errors, 201, load failure)
  - server POST rate limiting (429 burst)
  - `GET /api/events` ordering
  - panel `pendingFlush` hysteresis-flush flag

## [0.1.0] - 2026-11-13

### Added

- M4 polish:
  - **Ocean specular highlight** in the globe shader: the ocean mask is
    derived procedurally from the day texture, lit toward the sun
    (gone during the Hadean lava phase).
  - **Procedural cloud layer** on a transparent shell, era-gated on the
    Great Oxidation (no clouds in the pre-GOE haze, fading in
    ~2400–2100 Ma), with a **clouds on/off toggle in the HUD**.
  - **Mobile bottom sheet**: on ≤720px screens the event panel becomes
    an overlay bottom sheet over a full-height globe (40dvh collapsed,
    75dvh expanded, chevron toggle); the slider docks above the sheet.
  - Globe texture now ships as **WebP** (2048×1024, ~144 KB, was 463 KB
    JPEG); `cwebp -q 82`.
  - Verified the render-on-demand policy (draw only while controls move,
    time plays, or after resize) and the devicePixelRatio cap of 2.
- Version bump to 0.1.0 (first stable-ish release: M1–M4 complete).

## [0.0.4] - 2026-11-13

### Added

- M3 data layer:
  - **SQLite/Drizzle `events` table** (WAL) on the `epoch-earth_db`
    named volume; schema per the concept doc (Ma floats, importance,
    category, soft delete).
  - **66-event curated seed** (repo-versioned `server/data/seed-events.json`,
    stable ids, source URL + license per event), upserted on startup
    without resurrecting soft-deleted rows.
  - **API**: `GET /api/events` (explicit response shape, no email),
    `POST /api/events` (zod-validated: title ≤ 50 chars, number + unit
    Ga/Ma/ka/yrs BP/CE-BCE with optional CE/BCE and month/day for CE-BCE,
    uncertainty derived from what was typed),
    `DELETE /api/events/:id` (soft delete, user-submitted events only).
  - **Hardening**: rate limiting (120 req/min global, 10/min per
    POST/DELETE), 8 KB request body limit, `trustProxy` off (LAN-direct
    deployment), prepared statements throughout.
  - **Shared age math** (`src/time/age.ts`, client + server): CE y →
    `(presentYear − y)/1e6` Ma, BCE y → `(presentYear + y)/1e6` Ma.
  - **Submission form** in the event panel; the panel now fetches
    `/api/events` once on load instead of using the hard-coded list.

## [0.0.3] - 2026-11-13

### Added

- M2: ICS 2023-09 divisions + era-driven globe visuals.
- **ICS 2023-09 chronostratigraphic divisions** (eons, eras, periods,
  epochs — incl. the new "Ediacaran" period) as data in
  `src/data/divisions.ts`, with CGMW boundary colors.
- **Slider boundary ticks**: small ticks at every eon/era/period/epoch
  boundary along the timeline, colored by rank (eon/era = CGMW pink,
  period = CGMW orange, epoch = CGMW light blue).
- **HUD interval readout**: the geologic interval (eon · era · period,
  period-only in the Hadean) under the time readout.
- **Era-driven globe shader** replacing the plain Phong material:
  - Hadean lava glow (procedural crackle) fading out between 4.4 and
    4.0 Ga as the crust solidifies.
  - Snowball Earth: full white ice during the Huronian (2.4–2.2 Ga),
    Sturtian (717–660 Ma) and Marinoan (650–635 Ma) glaciations; lighter
    ice for the Quaternary ice ages (2.58 Ma – 10 ka).
  - Atmosphere: pre-GOE sulfur-haze rim transitioning to the blue GOE+
    atmosphere, rendered as a fresnel rim.
- **"Modern geography — illustrative"** label in the HUD (v1 honesty).

## [0.0.2] - 2026-11-13

### Added

- M1 vertical slice: Three.js textured Earth (NASA Blue Marble 2K, 2:1) +
  starfield + OrbitControls with damped, clamped zoom.
- Deep-time slider: native range input over the power-law mapping
  (Ma = 4540·(1−s)^k), time readout with one format per range
  (Ga / Ma / ka / yrs BP / CE-BCE), unit-aware arrow-key stepping
  (±1 yr / ±100 yr / ±10 ka / ±1 Ma, Shift ×10).
- Autoplay in slider space: play/pause, 1×–10× speed (1× = 10 min full
  sweep), stops at "today", no loop. `?k=4` URL toggle compares the
  k = 3 vs k = 4 scales.
- Event panel: 29 hard-coded events with point/range handling,
  slider-space linger, min-display hysteresis, importance cap, empty state.
- Rendering policy: render on demand, devicePixelRatio capped at 2.

## [0.0.1] - 2026-11-13

### Added

- M0 scaffold: Vite 8 + Svelte 5 + TypeScript frontend, Fastify 5 API
  (`GET /api/health`, `@fastify/static` serving `dist/`), Vitest harness.
- Single-container Docker Compose deploy (`app` on port 8100) with a named
  SQLite volume reserved for M3; `dist/` bind-mounted read-only so frontend
  rebuilds are live without a container restart.
- Toolchain versions locked: svelte 5.57.3, vite 8.3.8,
  @sveltejs/vite-plugin-svelte 7.3.1, three 0.187.0, fastify 5.12.8, @fastify/static 10.1.11, typescript 7.0.2,
  vitest 5.1.0.
