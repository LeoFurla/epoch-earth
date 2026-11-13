# Changelog

All notable changes to Epoch Earth are documented here.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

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
