# Changelog

All notable changes to Epoch Earth are documented here.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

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
