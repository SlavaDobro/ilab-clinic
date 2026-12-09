<script lang="ts">
  // First step of booking on a doctor page: pick address, day and time.
  // DEMO data: the clinic's backend will provide real Infoclinica slots in the same shape.
  type Day = { id: string; label: string; times: string[] };
  let {
    doctor,
    days,
    addresses = [] as { id: string; title: string }[],
  }: { doctor: string; days: Day[]; addresses?: { id: string; title: string }[] } = $props();

  const uid = Math.random().toString(36).slice(2, 8);
  let address = $state(addresses[0]?.id ?? '');
  let day = $state(days[0]?.id ?? '');
  let time = $state('');
  let message = $state('');
  let done = $state(false);

  let current = $derived(days.find((d) => d.id === day) ?? days[0]);

  function choose(t: string) { time = t; message = ''; }
  function submit() {
    if (!time) { message = 'Выберите удобное время'; return; }
    done = true;
    message = `Выбрано: ${current.label.toLowerCase()}, ${time}. Дальше: имя, телефон и согласие на обработку данных.`;
  }
</script>

<div class="slot-picker">
  {#if addresses.length > 1}
    <fieldset class="sp-field">
      <legend class="sp-legend">Адрес</legend>
      <div class="sp-row">
        {#each addresses as a}
          <label class="sp-chip" class:is-on={address === a.id}>
            <input type="radio" name="sp-addr-{uid}" value={a.id} bind:group={address} />
            {a.title}
          </label>
        {/each}
      </div>
    </fieldset>
  {/if}

  <fieldset class="sp-field">
    <legend class="sp-legend">День</legend>
    <div class="sp-row">
      {#each days as d}
        <label class="sp-chip" class:is-on={day === d.id}>
          <input type="radio" name="sp-day-{uid}" value={d.id} bind:group={day} onchange={() => (time = '')} />
          {d.label}
        </label>
      {/each}
    </div>
  </fieldset>

  <fieldset class="sp-field">
    <legend class="sp-legend">Время</legend>
    <div class="sp-times">
      {#each current.times as t}
        <label class="sp-time" class:is-on={time === t}>
          <input type="radio" name="sp-time-{uid}" value={t} checked={time === t} onchange={() => choose(t)} />
          {t}
        </label>
      {/each}
    </div>
  </fieldset>

  <button type="button" class="btn btn--primary sp-submit" onclick={submit}>
    {time ? `Записаться на ${time}` : 'Записаться'}
  </button>
  <p class="sp-msg" class:is-done={done} role="status" aria-live="polite">{message}</p>
  <p class="sp-note">Время в макете условное. Запись к врачу: {doctor}.</p>
</div>

<style>
  .slot-picker { display: grid; gap: 1.1rem; }
  .sp-field { border: 0; margin: 0; padding: 0; min-width: 0; }
  .sp-legend { padding: 0; margin-bottom: 0.5rem; font-weight: 600; font-size: 0.9375rem; }
  .sp-row, .sp-times { display: flex; flex-wrap: wrap; gap: 0.5rem; }
  .sp-times { display: grid; grid-template-columns: repeat(auto-fill, minmax(4.75rem, 1fr)); }
  .sp-chip, .sp-time {
    position: relative; display: inline-flex; align-items: center; justify-content: center; min-height: 2.75rem; padding: 0 1rem;
    border: 1px solid var(--line-strong, #b9c5d6); border-radius: var(--radius-s, 10px); background: var(--surface, #fff); cursor: pointer;
    font-variant-numeric: tabular-nums; transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;
  }
  .sp-chip:hover, .sp-time:hover { border-color: var(--brand, #001a8b); }
  .sp-chip input, .sp-time input { position: absolute; opacity: 0; inset: 0; margin: 0; cursor: pointer; }
  .sp-chip:has(input:focus-visible), .sp-time:has(input:focus-visible) { outline: 3px solid var(--focus, #001a8b); outline-offset: 2px; }
  .is-on { background: var(--brand, #001a8b); border-color: var(--brand, #001a8b); color: var(--on-brand, #fff); }
  .sp-submit { width: 100%; }
  .sp-msg { margin: 0; min-height: 1.4em; font-size: 0.9375rem; color: var(--danger, #b3261e); }
  .sp-msg.is-done { color: var(--ink, inherit); }
  .sp-note { margin: 0; font-size: 0.8125rem; color: var(--muted, #556274); }
</style>
