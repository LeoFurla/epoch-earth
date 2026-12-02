<script lang="ts">
  import { onMount } from 'svelte'
  import { K_PRESETS, type ScaleK } from '../time/mapping'
  import { PALEO_ASSETS, coverageSummary } from '../paleo/manifest'

  interface Props {
    k: ScaleK
    rotationOn: boolean
    /** false while the OS requests reduced motion — rotation must not animate */
    rotationAdjustable: boolean
    cloudsOn: boolean
    paleoOn: boolean
    setK: (next: ScaleK) => void
    setRotation: (on: boolean) => void
    setClouds: (on: boolean) => void
    setPaleo: (on: boolean) => void
    onClose: () => void
  }

  let {
    k,
    rotationOn,
    rotationAdjustable,
    cloudsOn,
    paleoOn,
    setK,
    setRotation,
    setClouds,
    setPaleo,
    onClose
  }: Props = $props()

  // Coverage wording generated from the manifest, not hardcoded: if the keyframe
  // set grows, the note follows it.
  const paleoCoverage = coverageSummary(PALEO_ASSETS)

  let dialogEl: HTMLDivElement

  /** Focusable controls inside the dialog, in DOM order (disabled ones skip). */
  function focusables(): HTMLElement[] {
    return Array.from(
      dialogEl.querySelectorAll<HTMLElement>('button:not([disabled], [aria-disabled="true"]), input, select')
    ).filter((el) => !el.hasAttribute('disabled'))
  }

  function onKeydown(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      // Escape closes the dialog and must not also collapse the mobile sheet.
      e.stopPropagation()
      onClose()
      return
    }
    if (e.key !== 'Tab') return
    // Minimal focus trap: wrap at both ends so keyboard use stays in the dialog.
    const items = focusables()
    if (items.length === 0) return
    const first = items[0]
    const last = items[items.length - 1]
    const active = document.activeElement
    const outside = !dialogEl.contains(active)
    if (e.shiftKey && (active === first || active === last || outside)) {
      // Shift+Tab from the first control (or focus sitting outside) → wrap to
      // the last one; otherwise the browser would leave the dialog.
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && (active === last || outside)) {
      // Focus sitting outside the dialog (e.g. after a click on its padding
      // area blurred to <body>) → bring it back to the first control.
      e.preventDefault()
      first.focus()
    }
  }

  onMount(() => {
    const first = focusables()[0]
    if (first) first.focus()
  })
</script>

<div
  class="settings-dialog"
  role="dialog"
  aria-modal="true"
  aria-labelledby="settings-title"
  bind:this={dialogEl}
  onkeydown={onKeydown}
>
  <header class="dialog-head">
    <h2 id="settings-title">Settings</h2>
    <button class="dialog-close" aria-label="Close settings" onclick={onClose}>×</button>
  </header>

  <section class="setting">
    <h3>Timeline scale</h3>
    <div class="k-group" role="radiogroup" aria-label="Timeline scale (k)">
      {#each K_PRESETS as preset}
        <label class="k-opt">
          <!-- checked + onchange (not bind:group) so setK remaps the slider and keeps the age pinned -->
          <input type="radio" name="scale-k" value={preset} checked={k === preset} onchange={() => setK(preset)} />
          k={preset}
        </label>
      {/each}
    </div>
    <p class="hint">How much of the timeline is given to recent time. Higher k resolves the last few hundred million years in more detail.</p>
  </section>

  <section class="setting">
    <h3>Ancient geography</h3>
    <button class="switch" role="switch" aria-checked={paleoOn} onclick={() => setPaleo(!paleoOn)}>
      {paleoOn ? 'on' : 'off'}
    </button>
    {#if paleoCoverage}
      <p class="hint">
        Baked paleogeography reconstructions replace the modern map wherever they exist: {paleoCoverage.hudText}. Off shows the
        modern daymap at every age. While a reconstruction is on screen its cloud shell is hidden — your cloud setting itself
        is unchanged. Coastline-only frames: no sea level, so dry land is overstated (sea level is planned for a later
        version). Ages older than the coverage show no land at all: an illustrative ocean surface, labelled as such.
      </p>
    {:else}
      <p class="hint">No reconstruction set is bundled with this build.</p>
    {/if}
  </section>

  <section class="setting">
    <h3>Ambient rotation</h3>
    <button
      class="switch"
      role="switch"
      aria-checked={rotationOn}
      aria-disabled={!rotationAdjustable}
      disabled={!rotationAdjustable}
      onclick={() => setRotation(!rotationOn)}
    >
      {rotationOn ? 'on' : 'off'}
    </button>
    <p class="hint">
      {#if rotationAdjustable}
        The globe drifts slowly under your hand; it pauses while you drag it and while the tab is hidden. It never changes the selected age.
      {:else}
        Your system requests reduced motion, so rotation stays off.
      {/if}
    </p>
  </section>

  <section class="setting">
    <h3>Clouds</h3>
    <button class="switch" role="switch" aria-checked={cloudsOn} onclick={() => setClouds(!cloudsOn)}>
      {cloudsOn ? 'on' : 'off'}
    </button>
    <p class="hint">Procedural cloud shell. Shown from about 2.1 billion years ago — older eras had no clouds.</p>
  </section>

  <p class="dialog-note">Saved on this device · autoplay speed stays on the timeline</p>
</div>

<style>
  .settings-dialog {
    width: min(30rem, calc(100% - 2rem));
    /* Capped to the space the backdrop leaves free: --dialog-v-gap is set on
       the backdrop (desktop: the HUD band + padding; mobile: the bottom sheet
       + padding), so the dialog can never be clipped or cover the slider. */
    max-height: calc(100dvh - var(--dialog-v-gap, 3.5rem));
    overflow-y: auto;
    background: rgba(11, 16, 26, 0.97);
    border: 1px solid var(--line);
    border-radius: 12px;
    box-shadow: 0 12px 40px rgba(0, 0, 0, 0.55);
    padding: 1rem 1.1rem 1.1rem;
  }

  .dialog-head {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    margin-bottom: 0.6rem;
  }

  .dialog-head h2 {
    margin: 0;
    font-size: 0.95rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: var(--muted);
  }

  .dialog-close {
    background: none;
    border: none;
    color: var(--muted);
    font-size: 1.2rem;
    line-height: 1;
    cursor: pointer;
  }
  .dialog-close:hover {
    color: var(--accent);
  }

  .setting {
    border-top: 1px solid var(--line);
    padding: 0.7rem 0 0.8rem;
  }
  .setting h3 {
    margin: 0 0 0.45rem;
    font-size: 0.9rem;
    font-weight: 600;
  }

  .hint {
    margin: 0.5rem 0 0;
    font-size: 0.78rem;
    line-height: 1.45;
    color: var(--muted);
  }

  /* k preset segmented control — same recipe as the old HUD control. */
  .k-group {
    display: flex;
    align-items: center;
    gap: 0.2rem;
  }
  .k-opt {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    padding: 0.3rem 0.45rem;
    background: rgba(11, 16, 26, 0.75);
    border: 1px solid var(--line);
    border-radius: 6px;
    color: var(--muted);
    font-size: 0.8rem;
    cursor: pointer;
  }
  .k-opt:has(input:checked) {
    color: var(--fg);
    border-color: var(--accent);
  }
  .k-opt input {
    margin: 0;
    width: 0.8rem;
    height: 0.8rem;
    accent-color: var(--accent);
  }

  /* On/off switch for the two boolean settings. */
  .switch {
    min-width: 3.6rem;
    padding: 0.35rem 0.6rem;
    background: rgba(11, 16, 26, 0.75);
    border: 1px solid var(--line);
    border-radius: 6px;
    color: var(--muted);
    font: inherit;
    font-size: 0.8rem;
    cursor: pointer;
  }
  .switch[aria-checked='true'] {
    color: var(--fg);
    border-color: var(--accent);
  }
  .switch:hover:not([disabled]) {
    color: var(--accent);
  }
  .switch[aria-disabled='true'] {
    opacity: 0.45;
    cursor: not-allowed;
  }

  .dialog-note {
    margin: 0.8rem 0 0;
    font-size: 0.72rem;
    color: var(--muted);
  }
</style>
