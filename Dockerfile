# Single app container: Fastify API + read-only bind-mounted dist/ (see compose.yml).
# Node 24 runs the TS server directly (native type stripping) — no runtime needed.
FROM node:24-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY server ./server
EXPOSE 8100
CMD ["node", "server/index.ts"]
