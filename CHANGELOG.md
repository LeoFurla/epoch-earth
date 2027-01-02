# Changelog

All notable changes to Epoch Earth are documented here.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [0.8.0] - 2027-01-01

### Added

- **V2.0b era palette** (illustrative, shader-only, data-free): the globe's era
  look is keyed on the bundled ICS divisions instead of hardcoded weights
  (`src/globe/era.ts`), so the palette follows the timescale.
  - **Hadean cooling sequence**: the steam atmosphere rises as the lava fades
    (crust forms, oceans condense) and is gone between the Neoarchean and
    Mesoarchean bases. It feeds a volumetric haze veil: a shell around the
    globe, not only the limb tint, steam-white during the steam phase and
    sulfur-hued in the pre-GOE haze. The shell is hidden at zero weight, so the
    modern path pays nothing for it.
  - **Faint young Sun**: surface light dims to ~72 % and warms in colour across
    the Archean, reaching modern output at the Phanerozoic base. Identity at
    modern weights, so the present day is unchanged.
  - **Latitude-shaped ice**: the glaciation weight now pushes the ice edge from
    the poles toward the equator, so Snowball states read as an extent
    hypothesis and the Quaternary tint as polar caps rather than a flat white
    wash. Full coverage still matches the old uniform white-out.
  - **Era land tint over the daymap**: barren rock before the land-plant
    boundary (Middle Ordovician base), greening through the
    Devonian/Carboniferous, handed back to the daymap by the Permian base.
  - **Era sea tint over the daymap**: the anoxic sea palette tints the daymap's
    ocean at pre-GOE ages, matching the ocean world's sea.
  - The tints apply only while the modern daymap is the surface authority:
    baked keyframes are data and stay untouched.
  - Every palette value is illustrative and the HUD keeps saying so; nothing
    implies a validated palaeoceanographic model.
- Tests: steam/sun/land-tint bands and their division-boundary contract,
  palette-helper blends, continuity and bounds for the new weights.

### Fixed

- **Mobile sheet / HUD collision**: on short screens (390x844, 390x700) the
  expanded event sheet's flat 75dvh lifted the docked slider band into the
  play/speed/settings row. The expanded sheet is now capped at
  `100dvh - HUD top inset - measured HUD band - slider band and gap`, so the
  cap follows the real HUD height (the reconstruction credit wraps on narrow
  widths) instead of a guess. The collapsed 40dvh sheet is unchanged.

## [0.7.1] - 2026-12-03

### Changed

- **An age without a reconstruction no longer shows modern continents.** The
  0.7.0 rule "documented gap → the modern daymap, labelled illustrative" is
  superseded: with Ancient geography on, 4540–1800 Ma now renders an
  **illustrative ocean world** — a global sea in the era's colour, the era's ice
  states, the pre-GOE haze rim, and no land at all. Showing North America at
  2.5 Ga read as a map, and the app has no map there (the research memo for the
  keyframe set is explicit: nothing usable exists before ~1.8 Ga).
  - `EraState` gains an **`ocean`** sea weight (0 = anoxic, dissolved-iron-rich
    euxinic sea → 1 = modern blue sea) ramped across **2400–2050 Ma** — a wider
    ramp than the atmosphere's, because the sea and the air are not the same
    curve — with `OCEAN_ANOXIC` / `OCEAN_MODERN` palette values and
    `oceanColor()`. Palette values, not a palaeoceanographic model.
  - `GlobeScene` gains a **land mask** (`uLand`) and the sea uniform (`uOcean`).
    The mask applies only while the modern daymap is the bound texture: it can
    never erase a baked keyframe or the asset-failure surface. The texture path
    is pixel-identical to 0.7.0.
  - HUD pill at gap ages: **"Illustrative ocean surface — no land
    reconstruction"**, or **"Illustrative molten surface — …"** for 4540–3800 Ma
    where the era state is Hadean lava rather than sea. The label describes what
    is on screen instead of naming a map that is not being shown.
  - The mask decision itself is a pure function (`src/globe/landMask.ts`,
    `landMaskFor`) so the rule that a keyframe or a failure surface can never be
    masked away is unit-tested, not just eyeballed in a browser.
- **With Ancient geography off, nothing changed:** the modern daymap at every
  age with the "Modern geography — illustrative" pill. That is what the toggle
  means, and the sea palette is not applied there.

### Tests

- 20 files / 146 tests (was 138): `tests/landMask.test.ts` pins the mask
  invariant (never over a keyframe, never over the failure surface, never with
  the setting off); the sea weight stays inside its claimed band (anoxic above
  2400 Ma, modern below 2050 Ma), it crossfades rather than switching, and the
  palette claim survives in the numbers (pre-GOE sea green-dominant, modern sea
  blue-dominant). `ocean` joined the continuity and range checks that already
  cover lava/ice/atmo/clouds.
- uitest **`gap-ocean-world.js`** measures surface edge energy: gap band
  3000/2500/2100/1801 Ma = **0.026–0.041**, every covered frame
  (1800/1000/300/66 Ma) = **0.058–0.072** — the gap band is smoother than any
  real reconstruction, and the frames keep their geography. Regression tasks
  `v20a-product-rule`, `v20a-dialog`, `v20a-spin-nudge` and `perf-v20a` stay
  green; modern path 835 KB first load / 9.77 MB heap / 23 FPS.

## [0.7.0] - 2026-12-02

### Added

- **V2.0a — "Ancient geography" is a user setting** (V2.0 milestone, first
  half): the M8 paleogeography keyframe layer leaves the `?paleo=1` dev flag
  and ships as a toggle in the settings dialog, **default on** on every device
  class (a static keyframe is not an animation, so there is no mobile default
  and no reduced-motion gate). Persisted in localStorage
  (`epoch-earth.paleo`, `src/state/paleoSetting.ts`) like rotation/clouds/k.
- **The three-case rule, each case labelled on screen** (`paleoVisualState`,
  `src/paleo/select.ts`):
  - inside a keyframe span → the baked frame plus a credit line (what the
    picture is, which age it is for, source link, license);
  - 4540–1800 Ma, where no reconstruction exists → the modern daymap with its
    era shading plus "No reconstruction for this age — Reconstructions exist
    back to ~1800 Ma" and the "Modern geography — illustrative" pill. This
    replaces the M8 prototype's blank globe for uncovered ages: a documented
    gap stated out loud beats an empty planet;
  - inside the coverage but with the baked texture missing (a bake/asset
    failure) → the explicit blank globe. Selection runs against the full
    generated plan, not only the assets that resolved, so a failure can never
    quietly fall back to modern geography. A texture that fails to load at
    runtime is remembered as failed and treated the same way.
- **Clouds are hidden while a reconstruction is on screen** — visually only:
  the modern cloud shell hides the coastlines the frame exists to show, and the
  stored cloud setting is untouched, so switching the keyframes off restores the
  user's clouds.
- **Camera focus follows the frame, never the user**: `focusLongitude` re-points
  once per keyframe and stops entirely as soon as the camera has been moved or a
  shared `?cam=` was restored.
- **Share URLs pin the state** (`?paleo=1` / `?paleo=0`, tri-state): a shared
  link wins over the stored setting for that load without rewriting it, and the
  M8-era `?paleo=1` links keep working verbatim.
- **Settings dialog, fourth section** with the toggle plus a coverage note
  generated from the manifest (`coverageSummary` in `src/paleo/manifest.ts`:
  "~1800 Ma → today · CAO2024 · CC BY 4.0") and the stated limitation that the
  coastline-only frames have no sea level, so dry land is overstated.

### Fixed

- The settings dialog no longer overlaps the HUD. Its clearance was a hardcoded
  11rem band, which the permanent reconstruction credit line outgrew; the HUD
  band is now measured and published as `--hud-band` (ResizeObserver in
  `App.svelte`), so the dialog clears the HUD whatever the current line count is
  (verified 1280×640, 1280×800; mobile keeps its sheet-anchored rule).

### Performance

- Modern path (toggle off) unchanged against the v0.6.0 baseline: 833 KB first
  load / 9.77 MB heap / 24 FPS headless. Default on adds exactly one keyframe
  texture (~30 KB); a full 1700 → 0 Ma scrub fetched 13 unique textures with 0
  repeats and the GPU cache stayed bounded at 4.

### Tests

- 19 files / 138 tests (was 120): `tests/paleoSetting.test.ts` (parse,
  round-trip, corrupt/broken storage, the URL pin not rewriting storage),
  share-URL pin round-trips, and the three-case rule including the
  missing-asset failure for every one of the 42 planned ages. The existing paleo
  manifest invariants (byte-for-byte textures, contiguous 0–1800 Ma coverage, no
  out-of-range claim, crust band labelled) are untouched.

### Known gaps

- Pre-existing, unchanged by this release and **not** fixed here: on some phone
  sizes (measured 390×844 and 390×700) the mobile bottom sheet at `75dvh` pushes
  the slider band up into the HUD control row, so ▶/speed/⚙ are covered while the
  event sheet is expanded. Found by the V2.0a uitest tasks; needs its own patch.
- Phone perf rows in `docs/PERF-BASELINE.md` are still TODO.

## [0.6.0] - 2026-12-02

### Added

- M8d — the paleogeography **asset set** behind `?paleo=1`: one 150 Ma
  prototype keyframe becomes **42 baked keyframes covering 1800–0 Ma with no
  gaps**, from a single plate model, **CAO2024** (Cao et al. 2024, Geoscience
  Frontiers 15:101922, CC BY 4.0).
  - **32 coastline keyframes** at 2048×1024 (538.8 → 2.58 Ma) and **10
    continental-crust keyframes** at 1024×512 (1800 → 590 Ma). Textures total
    **1.01 MB** — 3.4 % of the 30 MB V2 asset budget.
  - **Keyframe ages are ICS boundaries plus event anchors** (Pangaea assembly
    and breakup, South Atlantic rifting onset, Rodinia assembly and breakup,
    the Sturtian/Marinoan boundaries, Deccan volcanism), not an even grid.
    Each frame's span runs to the midpoint with its neighbouring ages, so the
    coverage is contiguous, never overlaps, and never crossfades two keyframes.
  - **`tools/paleo-keyframe-plan.ts`** is the single source of truth for the
    set (ages, anchors, model, resolution, coverage bounds) and derives the
    spans; **`tools/bake-paleo-set.ts`** fetches, bakes and regenerates
    `src/paleo/keyframes.generated.ts` — the per-frame table of age span,
    measured land fraction, polygon count, focus longitude and byte counts.
    `--check` re-rasterises each frame at half resolution and fails the bake if
    the land fraction moves (the unioned fill is resolution-independent);
    `--dry` measures without writing.
  - **`tools/paleo-bake-core.ts`**: the rasterisation, focus-longitude choice
    and PNG encoding now live in one module shared by both bakers. The focus
    longitude is measured per frame (area-weighted land inside a 180° window)
    instead of hand-picked.
  - **Manifest generated from the table**, with per-band wording: coastline
    frames read "Reconstruction ~X Ma" (confidence medium), crust frames read
    "Continental crust (not coastlines) ~X Ma" (confidence low) and say on
    screen that only reconstructed crust is drawn — the sea is missing and an
    assembled supercontinent reads as separate blocks.
  - Textures are pulled in with `import.meta.glob(…, query: '?url')`: the
    bundle carries only the URL map, and only the selected frame's PNG is
    fetched.
  - HUD credit line gains a **source link** (href = sourceUrl, full citation as
    its title) so the CC-BY dataset is traceable from the screen that uses it.

- The paleo texture cache in `GlobeScene` is **bounded** (4 entries, oldest
  non-displayed frame disposed). With one prototype frame it did not matter; with
  42, scrubbing 0–1800 Ma would have held every texture on the GPU at once.

### Changed

- The single MERDITH2021 prototype frame is replaced by the CAO2024 set. That
  is a measured choice, not a preference: CAO2024's baked land masks are
  pixel-identical to MERDITH2021 at 150 and 300 Ma (0.0 % differing pixels,
  1.2 % at 540 Ma), while MULLER2022 differs by 21–31 % of the map — so one
  reference frame now covers 1800–0 Ma without longitudes drifting between
  keyframes. PALEOMAP PaleoCoastlines stays the documented cross-check.
- `tools/bake-paleo-frame.ts` keeps its CLI and behaviour, now as a thin
  wrapper over the shared core.
- `tsconfig.json` includes `tools/`, so the bakers are typechecked.

### Tests

- 18 files / **120 tests** (was 18 / 112): the manifest must name a texture that
  exists on disk for every entry, **byte for byte** (the shipped file size must
  equal the size the bake recorded); the generated table's text must start with
  what the generator emits (no hand-edited asset table); coverage 0–1800 Ma contiguous with no
  gap or overlap; no age claimed outside the model's published range; the crust
  band labelled as crust; measured land fractions inside their bands and the
  Pangaea-assembly signal present in the numbers; and the generated table
  matching the keyframe plan exactly, which catches a stale asset table.

### Verified (uitest)

- `m8d-keyframes.js`: every age fetches exactly its own keyframe (700 → crust-720,
  300 → coastlines-299, 145 → coastlines-145, 2500 Ma → no paleo texture at all),
  the crust label reads on screen, and the credit line is legible at 1280×800 and
  390×844. No console errors, no 404s.
- `m8d-scrub.js`: 15 scrub steps from 1700 → 20 Ma crossing the crust/coastline
  band boundary — 15 texture requests, 0 repeats, the globe keeps rendering, and
  the HUD label flips from "Continental crust (not coastlines)" to
  "Reconstruction" at the boundary.

### Performance

- First load 630 KB → **645.6 KB** JS (the keyframe table and URL map) and 8.31 →
  8.46 KB CSS (the attribution link). Measured via uitest (`perf-m8d.js`): modern path 828 KB transfer,
  heap 9.8 MB, 24 FPS — unchanged from v0.5.0; the paleo path fetches the day
  map plus exactly one keyframe (24–32 KB coastlines, 7–10 KB crust). No
  texture is fetched for ages with no reconstruction.

## [0.5.0] - 2026-12-02

### Added

- M8c — paleogeography prototype, behind a dev flag (`?paleo=1`). Off unless
  the URL asks for it; the normal app is untouched.
  - **One baked keyframe**: Late Jurassic coastlines at 150 Ma, reconstructed
    from the CC-BY **MERDITH2021** plate model (GPlates Web Service,
    `wrap=true`) and baked to a **2048×1024 equirectangular** land/ocean map —
    32 KB. The globe shows Laurasia and Gondwana separated by the Tethys, with
    no South Atlantic and India as an island.
  - **`tools/bake-paleo-frame.ts`**: the baker lives in the repo. GeoJSON
    polygons in, equirectangular PNG out — scanline even-odd fill per polygon,
    unioned across overlapping continent polygons, PNG written with Node's
    zlib. No GDAL, no Python, no desktop GIS, so the whole asset pipeline runs
    in the existing node:24-slim container.
  - **Asset manifest** (`src/paleo/manifest.ts`) in the concept's `PaleoAsset`
    shape: age span, representation, source, citation, license, model version,
    resolution, temporal resolution, confidence and limitations. The app may
    only claim what the manifest covers.
  - **Explicit "no reconstruction" state** (`src/paleo/select.ts` + a
    `uNoData` shader weight): ages outside the manifest get a deliberately
    blank globe, the cloud shell switched off, and the HUD line "No
    reconstruction for this age — Reconstructions exist back to ~160 Ma". No
    silent fall back to modern geography.
  - HUD credit line replaces the "Modern geography — illustrative" pill while
    the flag is on: "Reconstruction ~150 Ma · Merdith et al. (2021) plate
    model · CC BY 4.0".
  - `?paleo=1` round-trips through the shareable URL (written only when on, so
    existing links keep their shape).

### Fixed

- The prototype now turns the globe toward the interesting side of a
  keyframe on first load (`focusLon` in the manifest → `focusLongitude`),
  because the default camera faces ~90°W, which in the Jurassic is open
  ocean: before this the prototype looked like a blue ball. The nudge happens
  once per page load; after that the user owns the view.

### Tests

- 18 files / **112 tests** (was 17 / 106): `tests/paleo.test.ts` covers
  keyframe coverage selection (inclusive bounds, the gap between two keyframes
  returns null, nearest centre wins on overlap), the coverage note, and
  manifest completeness (citation, license, limitations, confidence, id shape).

### Performance

- First load 627 KB → **630 KB** JS and 8.12 → 8.31 KB CSS; the paleo texture
  (32 KB) is fetched only when the flag is on. Heap and FPS unchanged.

## [0.4.0] - 2026-12-02

### Added

- M8a — the curated timeline now covers the Earth-system half of deep time,
  not only the history of life and humans. The seed grows from 66 to **119
  events** (geology 9 → 47, climate 12 → 23):
  - **Supercontinent cycle**: Nuna/Columbia assembly and breakup, Rodinia
    assembly and breakup, Pannotia, Gondwana assembly and final breakup,
    Laurussia, and — the entry that was entirely missing — **Pangaea's
    breakup**, plus the opening of the South Atlantic, the India/Antarctica /
    Australia separations, the Himalayan collision, the closing of the Tethys,
    the East African Rift and the closure of Panama.
  - **Great volcanic episodes**: Siberian Traps (the cause behind the Great
    Dying, which was previously listed causeless), Emeishan Traps,
    Karoo–Ferrar, Paraná–Etendeka, CAMP, Ontong Java, the Columbia River flood
    basalts and the Yellowstone hotspot, Archean greenstone crust.
  - **Great impacts**: Vredefort (the largest confirmed), Sudbury, Acraman,
    Popigai, Chesapeake Bay.
  - **Climate and ocean states**: Andean-Saharan and Late Paleozoic ice ages,
    the ice-free Mid-Cretaceous hothouse, PETM, Oceanic Anoxic Event 2, the
    long Permian–Triassic recovery, the onset of the Antarctic ice sheet, the
    Mid-Miocene optimum, the Messinian salinity crisis.
  - **Atmosphere, crust and deep time**: peak banded-iron deposition, the
    Canfield (sulfidic) ocean, the Neoproterozoic oxygen rise, the magma ocean
    solidifying, craton stabilisation, the Great Unconformity, why no seafloor
    older than ~200 Ma survives, and five orogenies (Caledonian, Variscan,
    Uralian, Laramide, Alpine).
  - Genuinely contested items are presented as contested in their description
    (Pannotia's existence, the onset of plate tectonics, Panama → Northern
    Hemisphere glaciation, the Himalayan collision age, the Mid-Cretaceous
    bounds, the euxinic-ocean model).
- **Event coordinates.** Curated events that have a place now carry
  present-day `lat`/`lon` (25 of them), stored in columns that already existed
  and were unused, and served by `GET /api/events`. This is the anchor V2.1
  event focus will need; there is no focus UI yet.
- **Publication uncertainty on curated ages.** 56 events now carry
  `uncertaintyMa` as a publication tolerance, so the contested Precambrian
  numbers no longer read as exact. It appears in the event detail view as the
  existing ± readout.
- **Long-duration events use ranges.** Time ranges grew from 14 to 59, so
  assemblies, breakup, glaciations and lava provinces stay on the panel while
  you scrub across them instead of flashing past as instants.

### Fixed

- Panel coverage holes found by sweeping the whole slider against the real
  content: the event panel used to be empty between 4432–4399 Ma (early
  Hadean), 242–231 Ma and 175–150 Ma. Added the magma-ocean solidification,
  Triassic reef recovery and the sauropod radiation; the widest remaining hole
  is ~5 Ma.

### Tests

- 17 files / **106 tests** (was 16 / 98). New `tests/eventDensity.test.ts`
  sweeps the full slider at k = 3, 4 and 5 against the real seed and asserts
  the panel never exceeds its cap, never has a hole wider than 10 Ma, and
  still surfaces the headline events. Seed invariants now cover coordinate
  pairs, uncertainty sanity, strict range ordering and Earth-system coverage.

### Notes

- Ages and sources come from the M8 source memos (`ideas/earth/FEATURES/`);
  descriptions are own-word summaries of cited reference articles, each event
  keeping its `sourceUrl` + `license`.
- Coordinates are deliberately omitted for Popigai and Acraman rather than
  publishing an unverified pin.

## [0.3.0] - 2026-11-24

### Added

- M7 — ambient globe rotation as a user setting, and a settings dialog.
  - **Ambient rotation**: the earth and cloud meshes drift slowly on their own
  (1.5°/s, about one turn every four minutes; the clouds drift at 1.3× so they
  are not locked to the surface). It is an independent setting — it has nothing
  to do with timeline autoplay and never changes the selected age. A single
  continuous render loop drives it (the one sanctioned exception to the
  render-on-demand policy; the devicePixelRatio cap of 2 is unchanged).
  - **Device-class defaults**: on for desktop/tablet, off for mobile (the media
  query matches the 720 px bottom-sheet breakpoint), off entirely when the OS
  requests `prefers-reduced-motion` (in that case the control is disabled and
  the dialog explains why). Persisted in localStorage (`epoch-earth.rotation`);
  a stored choice beats the device default on later visits.
  - **Interaction-aware**: only manual orbit/zoom pauses it (OrbitControls
  `start`/`end`, plus a 200 ms release cooldown so wheel zoom counts as an
  interaction), and it resumes on release. Dragging the timeline and autoplay
  never pause it. It stops while the tab is hidden (`visibilitychange`) and the
  loop is cancelled outright, restarting when the tab becomes visible again.
  - **The meshes rotate, never the camera**: `getCameraPose`/`setCameraPose`/
  `onPoseChange` and therefore the shareable `?cam=` parameter are untouched by
  the spin (no URL churn, no desync of a restored pose).
  - **Settings dialog** (`SettingsModal.svelte`, opened by the ⚙ button in the
  HUD): timeline scale (k presets), ambient rotation, cloud layer. Keyboard
  accessible — focus moves into the dialog on open and back to the trigger on
  close, Tab stays inside, Escape closes it (and does not also collapse the
  mobile sheet), a click outside closes it, and the event panel and slider are
  `inert` while it is open. The dialog is deliberately light-dimmed and docked
  below the HUD band on desktop so the globe stays visible while its own
  settings change. On phones the event sheet collapses when it opens (the two
  cannot share the screen) and the dialog is capped to the space above it.
  - Play/pause and the autoplay speed deliberately stay in the HUD: time is the
  main interaction and its controls belong on the timeline.

### Changed

- The k preset control and the ☁ cloud toggle left the HUD for the settings
  dialog; their global CSS moved into the dialog's scoped styles.
- The cloud layer toggle is now persisted (`epoch-earth.clouds`) — it used to
  reset to "on" on every page load. Era gating (the GOE fade-in) still applies.
- Opening the settings dialog counts as the first interaction, so the one-time
  intro hint dismisses with it.
- Review round 2 (fresh-eyes pass over the milestone diff): the visibility branch
  always re-arms via `requestRender()` (a hide/show inside the interaction
  cooldown can no longer strand the loop), Shift+Tab at the dialog's first
  control wraps instead of escaping the focus trap, `inert` is spelled
  `settingsOpen || undefined`, the dialog height is capped with a
  `--dialog-v-gap` the backdrop publishes (HUD band + slider band on desktop,
  sheet + slider band on mobile) so the dialog is never clipped and never
  covers the timeline, and the file header documents the sanctioned
  continuous-loop exception.
- `GlobeScene` keeps the earth/cloud meshes as instance fields (they were
  constructor locals) and its render pump now guards every re-arm: previously a
  `requestAnimationFrame` scheduled from the controls' own `change` event could
  be orphaned by the pump's own re-schedule, which — with a permanent loop —
  stacked several render calls per frame after the first interaction. Verified
  at one rAF callback per animation frame.

### Tests

- 14 → 16 test files, 87 → 98 tests: new `rotationSetting` (parse/persist,
  device-class defaults, CSS-breakpoint media query, reduced-motion gating) and
  `cloudSetting` (persisted on/off, corrupt-value and broken-storage fallbacks)
  suites.
- Visual/interaction verification via the `uitest` service (`m7-review`,
  `m7-spin-gating2`, `m7-idle-tail`): rotation on/off/persisted across a
  reload, paused while the pointer is held (0 rAF callbacks/1.5 s), resumed on
  release (~34), idle loop again with rotation off, single rAF per frame,
  reduced-motion defaults and dialog behaviour on desktop and 390 px mobile.
  `docs/PERF-BASELINE.md` v0.3.0 section: +8 KB transfer, heap unchanged, no
  FPS regression (23/24 desktop, 30 mobile).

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
    **3/4/5** as a segmented control in the HUD (default **3**), persisted
    in `localStorage`. Switching k keeps the displayed age pinned (the
    slider remaps). A valid `?k=` in a shared URL wins for that page load
    without rewriting the stored preference.
  - **Onboarding + accessibility**: one-time dismissible first-visit hint
    (auto-dismisses on the first timeline/globe/sheet interaction);
    `:focus-visible` outlines, `prefers-reduced-motion` support, `aria-expanded`
    on event rows, `Escape` collapses the mobile bottom sheet.

### Changed

- The old `?k=4` comparison URL override and the "try k=4" HUD link are
  removed in favour of the k setting (default k stays 3; a `?k=` in a
  shared URL sets it for that page load).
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
