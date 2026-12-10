<script lang="ts">
  // Booking control panel on the doctor page: address, day, time. Same logic as components/SlotPicker.svelte.
  // DEMO data: the clinic's backend will provide real Infoclinica slots in the same shape.
  type Day = { id: string; label: string; times: string[] };
  let {
    doctor,
    days,
    price = null,
    addresses = [] as { id: string; title: string }[],
  }: { doctor: string; days: Day[]; price?: number | null; addresses?: { id: string; title: string }[] } = $props();

  const uid = Math.random().toString(36).slice(2, 8);
  let address = $state(addresses[0]?.id ?? '');
  let day = $state(days[0]?.id ?? '');
  let time = $state('');
  let message = $state('');
  let done = $state(false);
  let current = $derived(days.find((d) => d.id === day) ?? days[0]);
  const rub = (n: number) => new Intl.NumberFormat('ru-RU').format(n) + ' ₽';
  const slotsWord = (n: number) => { const m10 = n % 10, m100 = n % 100; return m10 === 1 && m100 !== 11 ? 'окно' : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? 'окна' : 'окон'; };

  function submit() {
    if (!time) { done = false; message = 'Выберите удобное время'; return; }
    done = true;
    message = `Выбрано: ${current.label.toLowerCase()}, ${time}. Дальше: имя, телефон и согласие на обработку данных.`;
  }
</script>

<div class="bk">
  {#if addresses.length > 1}
    <fieldset class="bk-f">
      <legend class="a-label">Адрес</legend>
      <div class="bk-addr">
        {#each addresses as a}
          <label class:is-on={address === a.id}><input type="radio" name="bk-addr-{uid}" value={a.id} bind:group={address} />{a.title}</label>
        {/each}
      </div>
    </fieldset>
  {:else if addresses.length === 1}
    <p class="bk-place"><span class="a-label">Адрес</span>{addresses[0].title}</p>
  {/if}

  <fieldset class="bk-f">
    <legend class="a-label">День</legend>
    <div class="bk-days">
      {#each days as d}
        <label class:is-on={day === d.id}>
          <input type="radio" name="bk-day-{uid}" value={d.id} bind:group={day} onchange={() => { time = ''; message = ''; }} />
          <span class="bk-days__t">{d.label}</span>
          <span class="bk-days__n">{d.times.length} {slotsWord(d.times.length)}</span>
        </label>
      {/each}
    </div>
  </fieldset>

  <fieldset class="bk-f">
    <legend class="a-label">Время</legend>
    <div class="bk-times">
      {#each current.times as t}
        <label class:is-on={time === t}>
          <input type="radio" name="bk-time-{uid}" value={t} checked={time === t} onchange={() => { time = t; message = ''; }} />
          {t}
        </label>
      {/each}
    </div>
  </fieldset>

  {#if price}<p class="bk-sum"><span>Первичный приём</span><b>{rub(price)}</b></p>{/if}
  <button type="button" class="a-btn a-btn--rec a-btn--wide bk-go" onclick={submit}>{time ? `Записаться на ${time}` : 'Записаться'}</button>
  <p class="bk-msg" class:is-done={done} role="status" aria-live="polite">{message}</p>
  <p class="a-note">Время в макете условное. Запись к врачу: {doctor}.</p>
</div>

<style>
  .bk { display: grid; gap: 16px; }
  .bk-f { margin: 0; padding: 0; border: 0; min-width: 0; }
  .bk-f legend { padding: 0; margin-bottom: 8px; }
  .bk-f input { position: absolute; opacity: 0; width: 1px; height: 1px; }
  .bk-place { display: grid; gap: 4px; }
  .bk-addr { display: grid; gap: 6px; }
  .bk-addr label, .bk-days label, .bk-times label {
    position: relative; cursor: pointer; border: 1px solid var(--a-ctl); border-radius: var(--a-r1); background: var(--a-bg-2); color: var(--a-ink-2);
    transition: border-color 0.15s var(--a-ease), background-color 0.15s var(--a-ease), color 0.15s var(--a-ease);
  }
  .bk-addr label { display: flex; align-items: center; min-height: 44px; padding: 0 12px; }
  .bk-days { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; }
  .bk-days label { display: grid; gap: 1px; padding: 8px 10px; min-height: 52px; }
  .bk-days__t { font-weight: 600; color: var(--a-ink); font-size: 0.9375rem; }
  .bk-days__n { font-size: 0.75rem; color: var(--a-muted); }
  .bk-times { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; }
  .bk-times label { display: grid; place-items: center; min-height: 44px; font-weight: 500; font-variant-numeric: tabular-nums; color: var(--a-ink); }
  .bk-addr label:hover, .bk-days label:hover, .bk-times label:hover { border-color: var(--a-blue-ink); }
  .bk .is-on { border-color: var(--a-signal); background: rgba(232, 108, 0, 0.14); color: var(--a-ink); box-shadow: inset 0 -2px 0 var(--a-signal); }
  .bk label:has(input:focus-visible) { outline: 2px solid var(--a-focus); outline-offset: 2px; }
  .bk-sum { display: flex; justify-content: space-between; align-items: baseline; padding-top: 12px; border-top: 1px solid var(--a-line); font-size: 0.9375rem; color: var(--a-ink-2); }
  .bk-sum b { font: 500 1.25rem/1 var(--a-display); color: var(--a-ink); }
  .bk-go { min-height: 52px; font-size: 1rem; }
  .bk-msg { font-size: 0.9375rem; color: var(--a-signal-hi); }
  .bk-msg.is-done { color: var(--a-ok); }
</style>
