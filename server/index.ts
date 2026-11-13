import { buildApp } from './app.ts'

const PORT = Number(process.env.PORT ?? 8100)

const app = await buildApp({ logger: true })
await app.listen({ port: PORT, host: '0.0.0.0' })
