# Epoch Earth

Deep-time visualizer: a 3D Earth you can orbit while a time slider sweeps from
4.54 billion years ago to today, with a live event panel. Personal project: the
app runs on your own LAN over Tailscale (port 8100), no login in v1. This repo
is public source; the app itself is not hosted publicly.

## Layout

- `src/`: Svelte 5 frontend (Vite)
- `server/`: Fastify API (TypeScript, run directly by Node 24)
- `tests/`: Vitest
- `dist/`: frontend build output (gitignored, bind-mounted read-only)

## Develop (no npm on the host: run tooling in a container)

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

A rebuilt `dist/` is served from the host per request; no container restart is
needed after frontend changes.

## Credits

- Globe texture: NASA Blue Marble (public domain), 2K equirectangular daymap
  as distributed by Solar System Scope, shipped as WebP
  (`src/assets/earth-daymap.webp`).
- Chronostratigraphy: the International Chronostratigraphic Chart (edition
  2023-09), published by the International Commission on Stratigraphy (ICS),
  boundary colors by the Commission for the Geological Map of the World
  (CGMW), Paris. Boundary data (eons/eras/periods/epochs, in
  `src/data/divisions.ts`) taken from the ICS chart dataset
  [`i-c-stratigraphy/chart`](https://github.com/i-c-stratigraphy/chart),
  **CC BY 4.0**, via the
  [`vygstep/strat_chart`](https://github.com/vygstep/strat_chart) mirror.
  Glaciation intervals per the same timescale (Huronian, Sturtian, Marinoan,
  Quaternary).
- Palaeogeography keyframes (the **Ancient geography** setting, `?paleo=1|0`):
  **CAO2024** full-plate model: Cao, Collins, Pisarevsky, Flament, Li,
  Hasterok & Müller (2024), "Earth's tectonic and plate boundary evolution over
  1.8 billion years", *Geoscience Frontiers* 15:101922,
  [10.1016/j.gsf.2024.101922](https://doi.org/10.1016/j.gsf.2024.101922), data
  [10.5281/zenodo.13628813](https://doi.org/10.5281/zenodo.13628813),
  **CC BY 4.0**. Reconstructed at bake time with the
  [GPlates Web Service](https://gws.gplates.org) and rasterised by
  `tools/bake-paleo-set.ts`. Each manifest entry carries its own citation,
  license and limitations; the deep-time band is labelled "crust, not
  coastlines".

## License

Code: MIT (see `LICENSE`). Bundled assets keep their own terms: the globe
texture is public domain (NASA Blue Marble), the chronostratigraphy data is
ICS/CGMW as credited above, and the paleogeography keyframes are CAO2024,
CC BY 4.0 (Cao et al. 2024).

## Ports & volumes

- **8100**: single `app` container (API + static)
- `epoch-earth_db`: named SQLite volume (wired up in M3)

## Ancient geography (paleogeography keyframes)

A user setting: Settings → **Ancient geography**, default **on**, persisted in
localStorage (`epoch-earth.paleo`), and pinned by a shared link (`?paleo=1` /
`?paleo=0`; the link's value wins for that load, `?paleo=1` links from M8 keep
working verbatim):

    ?ma=300&k=3              # Pangaea merged (CAO2024 coastlines, CC BY 4.0)
    ?ma=1000&k=3             # Rodinia-era crust blocks (labelled: crust, not coastlines)
    ?ma=2500&k=3             # outside coverage -> illustrative ocean surface, no land
    ?ma=300&k=3&paleo=0      # modern daymap at every age

What the globe shows, by age (the rule the HUD states out loud):

| Age | Ancient geography on |
|---|---|
| inside a keyframe span | the baked frame + a credit line (what it is, which age, source, license); clouds hidden while it is on screen (the stored cloud setting is untouched) |
| 4540–1800 Ma (no reconstruction exists) | **no land is drawn at all**: an illustrative global ocean in the era's sea palette (anoxic green-grey before the Great Oxidation, blue after), with the era's ice states and a "No reconstruction for this age … Illustrative ocean surface — no land reconstruction" label. 4540–3800 Ma is the Hadean molten-crust state instead, and the pill says "molten surface" there. Inventing modern continents at 2.5 Ga would read as a map |
| inside coverage but the baked texture is missing | an explicit blank globe: an asset failure must look like a failure |

**42 baked keyframes from one plate model, CAO2024** (Cao et al. 2024, Gondwana
Research; CC BY 4.0), covering **1800–0 Ma with no gaps**:

| Band | Ages | Texture | What the HUD says it is |
|---|---|---|---|
| coastlines | 538.8 → 2.58 Ma (32 frames) | 2048×1024 PNG, 24–34 KB | "Reconstruction ~X Ma" |
| continental crust | 1800 → 590 Ma (10 frames) | 1024×512 PNG, 7–10 KB | "Continental crust (not coastlines) ~X Ma" |

Keyframe ages are ICS boundaries plus a few event anchors (Pangaea assembly and
breakup, South Atlantic rifting, Rodinia, the Snowball boundaries, Deccan); each
frame's span runs to the midpoint with its neighbours, so the coverage is
contiguous, never overlapping, and **never crossfaded**: an age outside the
coverage says so and shows **no land at all** (an illustrative ocean surface)
rather than inventing modern continents. Coastline-only frames overstate dry
land (no sea level: 33.6 % at 66 Ma), which the settings note states.
The manifest (`src/paleo/manifest.ts`) carries per-age span, source, citation,
license, confidence and limitations; selection is `src/paleo/select.ts`; the
measured per-frame table (age span, land fraction, focus longitude, byte counts)
is generated: `src/paleo/keyframes.generated.ts`.

### Baking the keyframe set

```bash
docker run --rm -v "$PWD":/app -w /app node:24-slim \
  node tools/bake-paleo-set.ts --check          # ~2 min, 42 keyframes, ≈1 MB out
```

Reads the plan (`tools/paleo-keyframe-plan.ts`), fetches reconstructed coastlines
from the GPlates Web Service, bakes each frame into `src/assets/paleo/` and
regenerates the manifest table. `--check` re-rasterises every frame at half
resolution and fails if the land fraction moves (the unioned fill is
resolution-independent, so a disagreement means a broken bake, not a different
coastline). `--dry` measures without writing; `--only <id>` restricts the run.

A single frame from GeoJSON you already have:

```bash
curl -o /tmp/frame.json "https://gws.gplates.org/reconstruct/coastlines/?time=150&model=CAO2024&wrap=true"
docker run --rm -v "$PWD":/app -v /tmp:/data -w /app node:24-slim \
  node tools/bake-paleo-frame.ts --in /data/frame.json --out /data/frame.png --width 2048
```

GeoJSON in, equirectangular land/ocean PNG out (~25–35 KB) in about 0.4 s. No
GDAL, no Python, no desktop GIS. The GPlates Web Service is a **baking tool
only**; the app serves the baked files and never calls it at runtime. Source
datasets, licenses and the model-family decision (CAO2024, measured against
MERDITH2021 and MULLER2022) are recorded in the project notes outside this repo.
