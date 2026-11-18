<script lang="ts">
  import { onMount, onDestroy } from 'svelte'
  import { GlobeScene } from './globe/GlobeScene'
  import { maFromSlider, sliderFromMa, K_DEFAULT, K_ALTERNATIVE, T0_MA, type ScaleK } from './time/mapping'
  import { formatAge } from './time/format'
  import { stepSlider } from './time/step'
  import { selectVisible, emptyState, MIN_DISPLAY_MS, type PanelState } from './panel/visibleEvents'
  import type { EpochEvent } from './data/events'
  import { fetchEvents } from './data/api'
  import { divisionAt, tickBoundaries, type TickBoundary } from './data/divisions'
  import SubmitForm from './components/SubmitForm.svelte'
  import textureUrl from './assets/earth-daymap.webp'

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
  // Fetched once on load (decision #4); all slider-tick lookups are local.
  let allEvents: EpochEvent[] = $state([])
  let eventsLoading = $state(true)
  let eventsError: string | null = $state(null)
  let cloudsOn = $state(true) // HUD toggle for the cloud layer
  let sheetExpanded = $state(false) // mobile bottom sheet, expanded?

  let canvasEl: HTMLCanvasElement
  let globe: GlobeScene | null = null
  let rafId: number | null = null
  let lastT = 0
  let staleTimer: number | null = null

  let ageMa = $derived(maFromSlider(s, k))
  let readout = $derived(formatAge(ageMa, PRESENT_YEAR))
  let eraText = $derived.by(() => {
    const div = divisionAt(ageMa)
    return [div.eon, div.era, div.period].filter((x): x is string => x !== null).join(' · ')
  })

  // ICS eon/era/period boundary ticks on the slider track (k is fixed per
  // page load, so positions are computed once).
  const TICK_HEIGHT: Record<TickBoundary['rank'], number> = { eon: 9, era: 6, period: 4 }
  interface Tick {
    pos: number
    h: number
    color: string
    label: string
  }
  const ticks: Tick[] = tickBoundaries().map((b) => ({
    pos: sliderFromMa(b.ma, k),
    h: TICK_HEIGHT[b.rank],
    color: b.color,
    label: `${b.name} — ${formatAge(b.ma, PRESENT_YEAR)}`
  }))

  function refreshPanel() {
    const res = selectVisible(allEvents, s, k, performance.now(), panelState)
    visible = res.visible
    panelState = res.state
    // Hysteresis entries are only pruned by the next selectVisible call, so
    // schedule one trailing pass: the panel clears MIN_DISPLAY_MS after the
    // last slider input even if the user never touches the slider again.
    if (res.pendingFlush) {
      if (staleTimer === null) {
        staleTimer = window.setTimeout(() => {
          staleTimer = null
          refreshPanel()
        }, MIN_DISPLAY_MS + 16)
      }
    } else if (staleTimer !== null) {
      clearTimeout(staleTimer)
      staleTimer = null
    }
  }

  async function loadEvents() {
    eventsLoading = true
    eventsError = null
    try {
      allEvents = await fetchEvents()
    } catch (err) {
      eventsError = err instanceof Error ? err.message : 'could not load events'
    } finally {
      eventsLoading = false
      refreshPanel()
    }
  }

  function setS(next: number) {
    s = next
    refreshPanel()
    globe?.setEra(maFromSlider(s, k))
  }

  function toggleClouds() {
    cloudsOn = !cloudsOn
    globe?.setCloudsEnabled(cloudsOn)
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
    globe?.setEra(maFromSlider(s, k))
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
    globe.setEra(maFromSlider(s, k))
    void loadEvents()
  })
  onDestroy(() => {
    if (rafId !== null) cancelAnimationFrame(rafId)
    rafId = null
    if (staleTimer !== null) clearTimeout(staleTimer)
    staleTimer = null
    globe?.dispose()
  })

  function ageLabel(ev: EpochEvent): string {
    const from = formatAge(ev.fromMa, PRESENT_YEAR)
    return ev.toMa === null ? from : `${from} – ${formatAge(ev.toMa, PRESENT_YEAR)}`
  }
</script>

<div class="app" class:app-expanded={sheetExpanded}>
  <div class="stage">
    <canvas class="globe-canvas" bind:this={canvasEl}></canvas>

    <header class="hud">
      <div class="readout" aria-label="Current age">{readout}</div>
      <div class="era-line" aria-label="Geologic interval">{eraText}</div>
      <div class="illus">Modern geography — illustrative</div>
      <div class="controls">
        <button class="play" aria-label={playing ? 'Pause' : 'Play'} onclick={togglePlay}>
          {playing ? '❚❚' : '▶'}
        </button>
        <select class="speed" bind:value={speed} aria-label="Autoplay speed">
          {#each Array.from({ length: 10 }, (_, i) => i + 1) as v}
            <option value={v}>{v}×</option>
          {/each}
        </select>
        <button class="cloud-toggle" onclick={toggleClouds} aria-pressed={cloudsOn}>
          ☁ {cloudsOn ? 'on' : 'off'}
        </button>
        <a class="k-toggle" href={k === K_DEFAULT ? `/?k=${K_ALTERNATIVE}` : '/'}>
          scale k={k}{k === K_DEFAULT ? ' · try k=4' : ' · back to k=3'}
        </a>
      </div>
    </header>

    <div class="slider-bar">
      <div class="ticks" aria-hidden="true">
        {#each ticks as t (t.label)}
          <span class="tick" style="left: {t.pos * 100}%; height: {t.h}px; background: {t.color}" title={t.label}></span>
        {/each}
      </div>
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
    <h2 class="panel-head">
      Events
      <button
        class="sheet-toggle"
        onclick={() => (sheetExpanded = !sheetExpanded)}
        aria-label={sheetExpanded ? 'Collapse event sheet' : 'Expand event sheet'}
      >
        {sheetExpanded ? '▾' : '▴'}
      </button>
    </h2>
    {#if eventsLoading}
      <p class="empty">Loading events…</p>
    {:else if eventsError}
      <div class="empty">
        <p>Events could not be loaded.</p>
        <p class="hint">{eventsError}</p>
      </div>
    {:else if visible.length === 0}
      <div class="empty">
        <p>Nothing recorded here yet.</p>
        <p class="hint">Add an event below to pin a moment to this timeline.</p>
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
    <SubmitForm onAdded={() => void loadEvents()} />
  </aside>
</div>
