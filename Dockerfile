# Single app container: Fastify API + read-only bind-mounted dist/ (see compose.yml).
# Node 24 runs the TS server directly (native type stripping) — no runtime needed.
FROM node:24-slim
WORKDIR /app
COPY package*.json ./
# --ignore-scripts: better-sqlite3 ships prebuilt binaries in the tarball and
# needs no build step (the slim image has no python/build tools for
# node-gyp's automatic rebuild trigger).
RUN npm ci --omit=dev --ignore-scripts
COPY server ./server
# shared deep-time math (src/time) is imported by the server too
COPY src/time ./src/time
# SQLite volume mount point (M3) must be writable by the runtime user
RUN mkdir -p /data && chown node:node /data
USER node
EXPOSE 8100
CMD ["node", "server/index.ts"]
