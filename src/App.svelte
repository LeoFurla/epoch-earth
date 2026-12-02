<script lang="ts">
  import { onMount, onDestroy } from 'svelte'
  import { GlobeScene } from './globe/GlobeScene'
  import { maFromSlider, sliderFromMa, type ScaleK } from './time/mapping'
  import { formatAge, formatMagnitude } from './time/format'
  import { stepSlider } from './time/step'
  import { initialK, saveStoredK } from './state/kSetting'
  import {
    mobileQuery,
    loadStoredRotation,
    saveStoredRotation,
    rotationAdjustable as isRotationAdjustable,
    type DeviceEnv
  } from './state/rotationSetting'
  import { loadStoredClouds, saveStoredClouds } from './state/cloudSetting'
  import { parseShare, encodeShare } from './share/url'
  import { selectVisible, emptyState, MIN_DISPLAY_MS, type PanelState } from './panel/visibleEvents'
  import type { EpochEvent } from './data/events'
  import { fetchEvents } from './data/api'
  import { divisionAt, tickBoundaries, type TickBoundary } from './data/divisions'
  import SubmitForm from './components/SubmitForm.svelte'
  import SettingsModal from './components/SettingsModal.svelte'
  import textureUrl from './assets/earth-daymap.webp'
  import { PALEO_ASSETS, paleoCredit } from './paleo/manifest'
  import { coverageNote, selectFrame } from './paleo/select'

  const PRESENT_YEAR = new Date().getFullYear()

  // Shareable URL (M6): parsed once on load — age, k, camera, selected event.
  const shared = parseShare(location.search)

  // Scale exponent (M6): presets 3/4/5, default 3, localStorage; a valid
  // ?k= from a shared link wins for this page load.
  let k = $state<ScaleK>(initialK(location.search))

  let s = $state(shared.ma !== null ? sliderFromMa(shared.ma, k) : 0) // 0 = 4540 Ma, 1 = today
  let playing = $state(false)
  let speed = $state(1) // 1×–10×; 1× = full sweep in 10 min (slider space)
  let visible: EpochEvent[] = $state([])
  let panelState: PanelState = $state(emptyState())
  let selectedId: string | null = $state(shared.eventId)
  // Fetched once on load (decision #4); all slider-tick lookups are local.
  let allEvents: EpochEvent[] = $state([])
  let eventsLoading = $state(true)
  let eventsError: string | null = $state(null)

  // Settings (M7). The device environment decides the rotation default:
  // on for desktop/tablet, off for mobile (the media query matches the CSS
  // mobile breakpoint), off entirely when the OS asks for reduced motion.
  const rmQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
  const mobileMq = mobileQuery()
  let reducedMotion = $state(rmQuery.matches)
  function deviceEnv(): DeviceEnv {
    return { mobile: mobileMq.matches, reducedMotion }
  }
  let rotationOn = $state(loadStoredRotation(deviceEnv()))
  // Reduced motion wins over the stored preference for this session (the
  // stored choice is kept — it comes back if the OS preference is lifted).
  let effectiveRotation = $derived(reducedMotion ? false : rotationOn)
  let cloudsOn = $state(loadStoredClouds()) // persisted since it moved to the settings modal
  let settingsOpen = $state(false) // settings dialog (M7)
  let sheetExpanded = $state(false) // mobile bottom sheet, expanded?
  // M8 prototype flag: ?paleo=1 swaps in baked paleogeography keyframes.
  // It is a dev flag — off unless the URL asks for it, and it is not a
  // setting the user is meant to discover.
  const paleoDev = shared.paleo
  let paleoFocussed = false // the camera nudge happens once per page load

  const INTRO_KEY = 'epoch-earth.intro-seen'
  function initialIntroSeen(): boolean {
    try {
      return localStorage.getItem(INTRO_KEY) === '1'
    } catch {
      return false
    }
  }
  let introSeen = $state(initialIntroSeen())
  function dismissIntro() {
    if (introSeen) return
    introSeen = true
    try {
      localStorage.setItem(INTRO_KEY, '1')
    } catch {
      // storage unavailable — the hint simply reappears next visit
    }
  }

  let canvasEl: HTMLCanvasElement
  let sheetToggleEl: HTMLButtonElement
  let settingsButtonEl: HTMLButtonElement
  let globe: GlobeScene | null = null
  let rafId: number | null = null
  let lastT = 0
  let staleTimer: number | null = null
  let urlTimer: number | null = null

  let ageMa = $derived(maFromSlider(s, k))
  let readout = $derived(formatAge(ageMa, PRESENT_YEAR))
  let eraText = $derived.by(() => {
    const div = divisionAt(ageMa)
    return [div.eon, div.era, div.period].filter((x): x is string => x !== null).join(' · ')
  })

  // ICS eon/era/period boundary ticks (M6: k is a live setting, so the
  // positions are derived instead of computed once per load).
  const TICK_HEIGHT: Record<TickBoundary['rank'], number> = { eon: 9, era: 6, period: 4 }
  interface Tick {
    pos: number
    h: number
    color: string
    label: string
  }
  let ticks: Tick[] = $derived.by(() =>
    tickBoundaries().map((b) => ({
      pos: sliderFromMa(b.ma, k),
      h: TICK_HEIGHT[b.rank],
      color: b.color,
      label: `${b.name} — ${formatAge(b.ma, PRESENT_YEAR)}`
    }))
  )

  function refreshPanel() {
    const res = selectVisible(allEvents, s, k, performance.now(), panelState)
    visible = res.visible
    panelState = res.state
    // If the selected event has left the panel — its time has passed
    // (hysteresis elapsed, handled by the trailing flush below) or it was
    // crowded out by the 5-slot cap — collapse the detail view.
    if (selectedId !== null && !visible.some((e) => e.id === selectedId)) {
      selectedId = null
      scheduleUrl()
    }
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
      // A shared ?ev= id that no longer exists (deleted) — drop the selection.
      if (selectedId !== null && !allEvents.some((e) => e.id === selectedId)) {
        selectedId = null
      }
    } catch (err) {
      eventsError = err instanceof Error ? err.message : 'could not load events'
    } finally {
      eventsLoading = false
      refreshPanel() // also collapses a shared ?ev= that isn't visible at the restored age
    }
  }

  function setS(next: number) {
    dismissIntro() // first timeline interaction = the hint has been read
    s = next
    refreshPanel()
    globe?.setEra(maFromSlider(s, k))
    applyPaleo(maFromSlider(s, k))
    scheduleUrl()
  }

  /** "± X · license · user note" — parts joined only when present. */
  function factLine(ev: EpochEvent): string {
    const parts: string[] = []
    if (ev.uncertaintyMa !== null && ev.uncertaintyMa > 0) parts.push(`± ${formatMagnitude(ev.uncertaintyMa)}`)
    if (ev.license) parts.push(ev.license)
    if (ev.userSubmitted) parts.push('user note')
    return parts.join(' · ')
  }

  function setK(next: ScaleK) {
    if (next === k) return
    const ma = maFromSlider(s, k)
    k = next
    saveStoredK(next)
    s = sliderFromMa(ma, next)
    refreshPanel()
    globe?.setEra(ma)
    applyPaleo(ma)
    scheduleUrl()
  }

  function selectEvent(id: string) {
    selectedId = selectedId === id ? null : id
    scheduleUrl()
  }

  function setClouds(on: boolean) {
    cloudsOn = on
    saveStoredClouds(on)
    globe?.setCloudsEnabled(on)
  }

  function setRotation(on: boolean) {
    rotationOn = on
    saveStoredRotation(on)
    globe?.setAmbientRotation(reducedMotion ? false : on)
  }

  function openSettings() {
    dismissIntro()
    // On phones the dialog and the event sheet cannot share the screen: the
    // sheet collapses so the dialog has the space above it.
    sheetExpanded = false
    settingsOpen = true
  }

  function closeSettings() {
    if (!settingsOpen) return
    settingsOpen = false
    settingsButtonEl?.focus() // focus back where the dialog came from
  }

  // OS reduced-motion changed mid-session: the globe must react immediately.
  function onReducedMotionChange(e: MediaQueryListEvent) {
    reducedMotion = e.matches
    globe?.setAmbientRotation(e.matches ? false : rotationOn)
  }

  function togglePlay() {
    dismissIntro()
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
    applyPaleo(maFromSlider(s, k))
    scheduleUrl()
    if (s >= 1) {
      playing = false
      rafId = null
      return
    }
    rafId = requestAnimationFrame(loop)
  }

  // Shareable URL (M6): trailing-debounced replaceState — the URL reflects
  // the state 300 ms after the last age/camera/selection change.
  function pushUrl() {
    if (globe === null) return
    const q = encodeShare({
      ma: maFromSlider(s, k),
      k,
      cam: globe.getCameraPose(),
      eventId: selectedId
    })
    history.replaceState(null, '', `?${q}`)
  }
  function scheduleUrl() {
    if (urlTimer !== null) clearTimeout(urlTimer)
    urlTimer = window.setTimeout(() => {
      urlTimer = null
      pushUrl()
    }, 300)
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

  // Escape closes the settings dialog first; otherwise it collapses the
  // mobile bottom sheet (not while typing in a field).
  function onGlobalKeydown(e: KeyboardEvent) {
    if (e.key === 'Tab' && settingsOpen) {
      // Tab landed outside the open dialog (HUD buttons are still reachable)
      // — pull the focus back into the dialog instead of leaving the modal.
      const dialog = document.querySelector<HTMLElement>('.settings-dialog')
      if (dialog && !dialog.contains(e.target as Node)) {
        e.preventDefault()
        dialog.querySelector<HTMLElement>('button, input, select')?.focus()
      }
      return
    }
    if (e.key !== 'Escape') return
    if (settingsOpen) {
      closeSettings()
      return
    }
    if (!sheetExpanded) return
    const t = e.target as HTMLElement | null
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')) return
    sheetExpanded = false
    sheetToggleEl?.focus()
  }

  /**
   * M8 prototype (dev flag): show a baked reconstruction when the manifest
   * covers this age, and an explicit "no reconstruction" globe when it does
   * not — never a silent fall back to modern geography (concept §5).
   */
  function applyPaleo(ma: number): void {
    if (!paleoDev) return
    const asset = selectFrame(PALEO_ASSETS, ma)
    globe?.setPaleoFrame(asset === null ? null : asset.assetUrl, asset === null)
    // Point the camera at the interesting side of the reconstruction once, on
    // first load only — after that the user owns the view (and the spin).
    if (asset && !paleoFocussed && asset.focusLon !== undefined) {
      paleoFocussed = true
      globe?.focusLongitude(asset.focusLon)
    }
  }

  /**
   * HUD line + attribution for the reconstruction on screen. One selection per
   * age change: the credit text names the source and license, and the link
   * carries the full citation so a CC-BY dataset is traceable from the screen
   * it is used on.
   */
  let paleoStatus = $derived.by(() => {
    if (!paleoDev) return { line: '', sourceUrl: '', citation: '' }
    const asset = selectFrame(PALEO_ASSETS, ageMa)
    if (asset !== null) {
      return {
        line: `${paleoCredit(asset)} · ${asset.license}`,
        sourceUrl: asset.sourceUrl,
        citation: asset.citation
      }
    }
    const note = coverageNote(PALEO_ASSETS, ageMa)
    return {
      line: `No reconstruction for this age${note ? ` — ${note}` : ''}`,
      sourceUrl: '',
      citation: ''
    }
  })

  onMount(() => {
    globe = new GlobeScene(canvasEl, textureUrl)
    globe.onPoseChange = () => scheduleUrl()
    if (shared.cam !== null) globe.setCameraPose(shared.cam)
    globe.setEra(maFromSlider(s, k))
    applyPaleo(maFromSlider(s, k))
    globe.setCloudsEnabled(cloudsOn)
    globe.setAmbientRotation(effectiveRotation)
    window.addEventListener('keydown', onGlobalKeydown)
    rmQuery.addEventListener('change', onReducedMotionChange)
    void loadEvents()
  })
  onDestroy(() => {
    window.removeEventListener('keydown', onGlobalKeydown)
    rmQuery.removeEventListener('change', onReducedMotionChange)
    if (rafId !== null) cancelAnimationFrame(rafId)
    rafId = null
    if (staleTimer !== null) clearTimeout(staleTimer)
    staleTimer = null
    if (urlTimer !== null) clearTimeout(urlTimer)
    urlTimer = null
    globe?.dispose()
  })

  function ageLabel(ev: EpochEvent): string {
    const from = formatAge(ev.fromMa, PRESENT_YEAR)
    return ev.toMa === null ? from : `${from} – ${formatAge(ev.toMa, PRESENT_YEAR)}`
  }
</script>

<div class="app" class:app-expanded={sheetExpanded}>
  <div class="stage">
    <canvas class="globe-canvas" bind:this={canvasEl} onpointerdown={dismissIntro}></canvas>

    <header class="hud">
      <div class="readout" aria-label="Current age">{readout}</div>
      <div class="era-line" aria-label="Geologic interval">{eraText}</div>
      {#if paleoDev}
        <!-- The "modern geography" pill would contradict the credit line. -->
        <div class="paleo-note" role="status">
          {paleoStatus.line}
          {#if paleoStatus.sourceUrl !== ''}
            <a class="paleo-src" href={paleoStatus.sourceUrl} rel="noopener noreferrer" title={paleoStatus.citation}>
              source
            </a>
          {/if}
        </div>
      {:else}
        <div class="illus">Modern geography — illustrative</div>
      {/if}
      <div class="controls">
        <button class="play" aria-label={playing ? 'Pause' : 'Play'} onclick={togglePlay}>
          {playing ? '❚❚' : '▶'}
        </button>
        <select class="speed" bind:value={speed} aria-label="Autoplay speed">
          {#each Array.from({ length: 10 }, (_, i) => i + 1) as v}
            <option value={v}>{v}×</option>
          {/each}
        </select>
        <!-- Settings (k, rotation, clouds) moved to a dialog (M7); the
             timeline controls (play, speed) stay here: time is the main
             interaction and belongs on the timeline. -->
        <button
          class="settings-open"
          bind:this={settingsButtonEl}
          onclick={openSettings}
          aria-haspopup="dialog"
          aria-expanded={settingsOpen}
        >
          ⚙ Settings
        </button>
      </div>
    </header>

    <div class="slider-bar" inert={settingsOpen || undefined}>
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

    {#if !introSeen}
      <div class="intro-hint" role="note">
        <span>Drag to orbit · move the timeline through deep time · click an event for details</span>
        <button aria-label="Dismiss hint" onclick={dismissIntro}>×</button>
      </div>
    {/if}

    {#if settingsOpen}
      <div
        class="settings-backdrop"
        onclick={(e) => {
          // Click outside the dialog closes it; clicks inside stay in the dialog.
          if (e.target === e.currentTarget) closeSettings()
        }}
      >
        <SettingsModal
          {k}
          rotationOn={effectiveRotation}
          rotationAdjustable={isRotationAdjustable(deviceEnv())}
          {cloudsOn}
          setK={setK}
          setRotation={setRotation}
          setClouds={setClouds}
          onClose={closeSettings}
        />
      </div>
    {/if}
  </div>

  <aside class="panel" aria-label="Events" inert={settingsOpen || undefined}>
    <h2 class="panel-head">
      Events
      <button
        class="sheet-toggle"
        bind:this={sheetToggleEl}
        onclick={() => {
          dismissIntro()
          sheetExpanded = !sheetExpanded
        }}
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
            <button
              class="ev-row"
              onclick={() => selectEvent(ev.id)}
              aria-expanded={selectedId === ev.id}
              aria-controls={selectedId === ev.id ? `ev-detail-${ev.id}` : undefined}
            >
              <span class="ev-title">{ev.title}</span>
              <span class="ev-meta">
                <span class="cat">{ev.category}</span>
                <span class="age">{ageLabel(ev)}</span>
              </span>
            </button>
            {#if selectedId === ev.id && (ev.body || ev.sourceUrl || factLine(ev))}
              <div class="ev-detail" id={`ev-detail-${ev.id}`}>
                {#if ev.body}
                  <p class="ev-body">{ev.body}</p>
                {/if}
                {#if factLine(ev)}
                  <p class="ev-facts">{factLine(ev)}</p>
                {/if}
                {#if ev.sourceUrl}
                  <a class="ev-source" href={ev.sourceUrl} target="_blank" rel="noopener noreferrer">Source ↗</a>
                {/if}
              </div>
            {/if}
          </li>
        {/each}
      </ul>
    {/if}
    <SubmitForm onAdded={() => void loadEvents()} />
  </aside>
</div>
