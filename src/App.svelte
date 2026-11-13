<script lang="ts">
  import { onMount, onDestroy } from 'svelte'
  import { GlobeScene } from './globe/GlobeScene'
  import { maFromSlider, K_DEFAULT, K_ALTERNATIVE, type ScaleK } from './time/mapping'
  import { formatAge } from './time/format'
  import { stepSlider } from './time/step'
  import { selectVisible, emptyState, type PanelState } from './panel/visibleEvents'
  import { HARDCODED_EVENTS, type EpochEvent } from './data/events'
  import textureUrl from './assets/earth-daymap.jpg'

  const PRESENT_YEAR = new Date().getFullYear()

  // Scale exponent: k = 3 default, ?k=4 in the URL to compare (M1 decision #1).
  const k: ScaleK =
    new URLSearchParams(location.search).get('k') === String(K_ALTERNATIVE)
      ? K_ALTERNATIVE
      : K_DEFAULT

  let s = $state(0) // slider position: 0 = 4540 Ma, 1 = today
  let playing = $state(false)
  let speed = $state(1) // 1×–10×; 1× = full sweep in 10 min (slider space)
  let visible: EpochEvent[] = $state([])
  let panelState: PanelState = $state(emptyState())

  let canvasEl: HTMLCanvasElement
  let globe: GlobeScene | null = null
  let rafId: number | null = null
  let lastT = 0

  let ageMa = $derived(maFromSlider(s, k))
  let readout = $derived(formatAge(ageMa, PRESENT_YEAR))

  function refreshPanel() {
    const res = selectVisible(HARDCODED_EVENTS, s, k, performance.now(), panelState)
    visible = res.visible
    panelState = res.state
  }

  function setS(next: number) {
    s = next
    refreshPanel()
    globe?.requestRender()
  }

  function togglePlay() {
    playing = !playing
    if (playing) {
      lastT = performance.now()
      rafId = requestAnimationFrame(loop)
    } else if (rafId !== null) {
      cancelAnimationFrame(rafId)
      rafId = null
    }
  }

  // Autoplay advances s linearly: ds/dt = speed / 600 s⁻¹ (1× = 10 min sweep).
  // Stops at "today" (s = 1), does not loop.
  function loop(t: number) {
    if (!playing) return
    const dt = Math.min((t - lastT) / 1000, 0.1)
    lastT = t
    s = Math.min(1, s + (speed / 600) * dt)
    refreshPanel()
    globe?.requestRender()
    if (s >= 1) {
      playing = false
      rafId = null
      return
    }
    rafId = requestAnimationFrame(loop)
  }

  // Unit-aware arrow-key stepping (§7.1): the range input's native arrow
  // behaviour steps in slider space, which cannot resolve recent time.
  function onKeydown(e: KeyboardEvent) {
    const dir =
      e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : 0
    if (!dir) return
    e.preventDefault()
    setS(stepSlider(s, k, dir, e.shiftKey))
  }

  onMount(() => {
    globe = new GlobeScene(canvasEl, textureUrl)
    refreshPanel()
  })
  onDestroy(() => {
    if (rafId !== null) cancelAnimationFrame(rafId)
    rafId = null
    globe?.dispose()
  })

  function ageLabel(ev: EpochEvent): string {
    const from = formatAge(ev.fromMa, PRESENT_YEAR)
    return ev.toMa === null ? from : `${from} – ${formatAge(ev.toMa, PRESENT_YEAR)}`
  }
</script>

<div class="app">
  <div class="stage">
    <canvas class="globe-canvas" bind:this={canvasEl}></canvas>

    <header class="hud">
      <div class="readout" aria-label="Current age">{readout}</div>
      <div class="controls">
        <button class="play" aria-label={playing ? 'Pause' : 'Play'} onclick={togglePlay}>
          {playing ? '❚❚' : '▶'}
        </button>
        <select class="speed" bind:value={speed} aria-label="Autoplay speed">
          {#each Array.from({ length: 10 }, (_, i) => i + 1) as v}
            <option value={v}>{v}×</option>
          {/each}
        </select>
        <a class="k-toggle" href={k === K_DEFAULT ? `/?k=${K_ALTERNATIVE}` : '/'}>
          scale k={k}{k === K_DEFAULT ? ' · try k=4' : ' · back to k=3'}
        </a>
      </div>
    </header>

    <div class="slider-bar">
      <input
        type="range"
        min="0"
        max="1"
        step="0.00001"
        value={s}
        oninput={(e) => setS(parseFloat(e.currentTarget.value))}
        onkeydown={onKeydown}
        aria-label="Time position — 4.54 billion years ago to today"
      />
      <div class="slider-labels">
        <span>4.54 Ga</span>
        <span>today</span>
      </div>
    </div>
  </div>

  <aside class="panel" aria-label="Events">
    <h2>Events</h2>
    {#if visible.length === 0}
      <div class="empty">
        <p>Nothing recorded here yet.</p>
        <p class="hint">When submissions arrive, an event you add pins a moment to this timeline.</p>
      </div>
    {:else}
      <ul>
        {#each visible as ev (ev.id)}
          <li>
            <div class="ev-title">{ev.title}</div>
            <div class="ev-meta">
              <span class="cat">{ev.category}</span>
              <span class="age">{ageLabel(ev)}</span>
            </div>
          </li>
        {/each}
      </ul>
    {/if}
  </aside>
</div>
