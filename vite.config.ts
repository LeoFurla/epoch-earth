import { defineConfig } from 'vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'

export default defineConfig({
  plugins: [svelte()],
  server: {
    // dev proxy: the Svelte dev server (5173) forwards API calls to Fastify (8100)
    proxy: {
      '/api': 'http://localhost:8100'
    }
  }
})
