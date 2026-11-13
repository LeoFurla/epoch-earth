<script lang="ts">
  import { onMount } from 'svelte'

  let status = 'checking API…'
  let ok = false

  onMount(async () => {
    try {
      const res = await fetch('/api/health')
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data = (await res.json()) as { name: string; version: string }
      status = `API ok — ${data.name} v${data.version}`
      ok = true
    } catch {
      status = 'API unreachable (is the Fastify server running on :8100?)'
    }
  })
</script>

<main>
  <h1>Epoch Earth</h1>
  <p class="subtitle">Deep-time visualizer — M0 scaffold (globe, slider and panel land in M1+)</p>
  <p class="status" class:ok={ok}>{status}</p>
</main>
