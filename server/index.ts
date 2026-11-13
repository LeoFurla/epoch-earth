import Fastify from 'fastify'
import fastifyStatic from '@fastify/static'

const PORT = Number(process.env.PORT ?? 8100)
const DIST_DIR = process.env.DIST_DIR ?? new URL('../dist', import.meta.url).pathname

const app = Fastify({ logger: true })

// Serve the Vite build (dist/) read-only. Inside the container dist/ is a
// read-only bind mount of the host's dist/, so a rebuilt frontend is picked
// up without restarting the container.
await app.register(fastifyStatic, { root: DIST_DIR, index: ['index.html'] })

app.get('/api/health', () => ({
  status: 'ok',
  name: 'epoch-earth',
  version: '0.0.1'
}))

// API 404s stay JSON; anything else falls back to the SPA entry page.
app.setNotFoundHandler((req, reply) => {
  if (req.raw.url?.startsWith('/api/')) {
    return reply.status(404).send({ error: 'not found' })
  }
  return reply.sendFile('index.html')
})

await app.listen({ port: PORT, host: '0.0.0.0' })
