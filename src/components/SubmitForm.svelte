<script lang="ts">
  import { AGE_UNITS, type AgeUnit, type CalendarEra } from '../time/age'
  import { submitEvent, type SubmitInput, type SubmitResult } from '../data/api'

  let { onAdded }: { onAdded: () => void } = $props()

  let title = $state('')
  let valueText = $state('')
  let unit = $state<AgeUnit>('Ma')
  let era = $state<CalendarEra>('CE')
  let month = $state('')
  let day = $state('')
  let busy = $state(false)
  let status = $state<{ text: string; ok: boolean } | null>(null)

  const isCalendar = $derived(unit === 'CE-BCE')

  function reset() {
    title = ''
    valueText = ''
    month = ''
    day = ''
  }

  async function onSubmit() {
    const value = Number(valueText)
    if (busy || !title.trim() || !Number.isFinite(value) || value <= 0) return
    busy = true
    status = null
    const input: SubmitInput = {
      title: title.trim(),
      value,
      unit,
      era: isCalendar ? era : undefined,
      month: isCalendar && month !== '' ? Number(month) : undefined,
      day: isCalendar && day !== '' ? Number(day) : undefined
    }
    let result: SubmitResult
    try {
      result = await submitEvent(input)
    } catch (err) {
      // Network failure or unexpected response — surface it and keep the form
      // usable (M5 fix: a thrown 429 used to leave the form wedged at busy).
      result = { ok: false, message: err instanceof Error ? err.message : 'submission failed' }
    }
    status = { text: result.message, ok: result.ok }
    if (result.ok) {
      reset()
      onAdded()
    }
    busy = false
  }
</script>

<form class="submit" onsubmit={(e) => { e.preventDefault(); void onSubmit() }}>
  <h3>Add an event</h3>
  <label class="field">
    <span>Event</span>
    <input type="text" maxlength="50" bind:value={title} placeholder="What happened?" required />
  </label>
  <div class="age-row">
    <label class="field">
      <span>Age</span>
      <input type="number" step="any" min="0" bind:value={valueText} placeholder="66" required />
    </label>
    <label class="field">
      <span>Unit</span>
      <select bind:value={unit}>
        {#each AGE_UNITS as u}
          <option value={u}>{u}</option>
        {/each}
      </select>
    </label>
  </div>
  {#if isCalendar}
    <div class="age-row">
      <label class="field radio">
        <input type="radio" name="era" value="CE" bind:group={era} />
        <span>CE</span>
      </label>
      <label class="field radio">
        <input type="radio" name="era" value="BCE" bind:group={era} />
        <span>BCE</span>
      </label>
      <label class="field">
        <span>Month</span>
        <input type="number" min="1" max="12" bind:value={month} placeholder="—" />
      </label>
      <label class="field">
        <span>Day</span>
        <input type="number" min="1" max="31" bind:value={day} placeholder="—" />
      </label>
    </div>
  {/if}
  <button type="submit" disabled={busy}>Submit</button>
  {#if status}
    <p class="status" class:ok={status.ok} role="status" aria-live="polite">{status.text}</p>
  {/if}
</form>

<style>
  .submit {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    margin-top: 1rem;
    padding-top: 1rem;
    border-top: 1px solid var(--border, rgba(255, 255, 255, 0.15));
  }
  h3 {
    margin: 0;
    font-size: 0.95rem;
  }
  .field {
    display: flex;
    flex-direction: column;
    gap: 0.15rem;
    flex: 1;
  }
  .field span {
    font-size: 0.7rem;
    opacity: 0.65;
  }
  .field.radio {
    flex-direction: row;
    align-items: center;
  }
  .age-row {
    display: flex;
    gap: 0.5rem;
  }
  input,
  select {
    font: inherit;
    background: transparent;
    color: inherit;
    border: 1px solid var(--border, rgba(255, 255, 255, 0.2));
    border-radius: 6px;
    padding: 0.3rem 0.5rem;
  }
  button {
    font: inherit;
    padding: 0.4rem 0.7rem;
    border: 1px solid var(--border, rgba(255, 255, 255, 0.2));
    border-radius: 6px;
    background: rgba(80, 140, 255, 0.25);
    color: inherit;
    cursor: pointer;
  }
  button:disabled {
    opacity: 0.5;
    cursor: wait;
  }
  .status {
    margin: 0;
    font-size: 0.8rem;
    color: #ff9b9b;
  }
  .status.ok {
    color: #9bff9b;
  }
</style>
