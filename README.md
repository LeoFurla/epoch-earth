# Epoch Earth

Deep-time visualizer: a 3D Earth you can orbit while a time slider sweeps from
4.54 billion years ago to today, with a live event panel. Personal homelab app —
LAN `ip:8100`, no login in v1.

**Status: M7** (v0.3.0) — ambient globe rotation as a user setting, plus a
settings dialog for the timeline scale (k), rotation and the cloud layer.
Earlier milestones: M5 stabilisation (0.1.1), M6 UX redesign + shareable URLs
+ event detail view + k setting (0.2.0), M3 SQLite/Drizzle events, M2 ICS
divisions + era shader, M1 vertical slice. Full spec:
`/DATA/AppData/dev/ideas/earth/CONCEPT.md`.

## Layout

- `src/` — Svelte 5 frontend (Vite)
- `server/` — Fastify API (TypeScript, run directly by Node 24)
- `tests/` — Vitest
- `dist/` — frontend build output (gitignored, bind-mounted read-only)

## Develop (no npm on the host — run tooling in a container)

```sh
# install
docker run --rm -v "$PWD":/app -w /app node:24-slim sh -c "npm install"

# typecheck + tests
docker run --rm -v "$PWD":/app -w /app node:24-slim sh -c "npm run typecheck && npm test"

# build the frontend into dist/
docker run --rm -v "$PWD":/app -w /app node:24-slim sh -c "npm run build"

# dev servers (two terminals, both containerized)
docker run --rm -v "$PWD":/app -w /app -p 5173:5173 node:24-slim sh -c "npm run dev:client"
docker run --rm -v "$PWD":/app -w /app -p 8100:8100 node:24-slim sh -c "npm run dev:api"
```

## Deploy

```sh
cp .env.example .env
docker compose build && docker compose up -d
# → http://<lan-ip>:8100  (Tailscale works too)
```

A rebuilt `dist/` is served from the host per request — no container restart
needed after frontend changes.

## Credits

- Globe texture: NASA Blue Marble (public domain), 2K equirectangular daymap
  as distributed by Solar System Scope, shipped as WebP
  (`src/assets/earth-daymap.webp`).
- Chronostratigraphy: ICS 2023-09 boundary data as published in the
  [`vygstep/strat_chart`](https://github.com/vygstep/strat_chart) repository
  (eons/eras/periods/epochs incl. CGMW boundary colors, in
  `src/data/divisions.ts`). Glaciation intervals per the ICS 2023-09
  timescale (Huronian, Sturtian, Marinoan, Quaternary).

## Ports & volumes

- **8100** — single `app` container (API + static)
- `epoch-earth_db` — named SQLite volume (wired up in M3)
