<script lang="ts">
  // Booking on the doctor page: "Когда вам удобно?" → address, day, time.
  // A time picked in the catalogue arrives as ?day=…&time=… and is preselected.
  // DEMO data: the clinic's backend will provide real Infoclinica slots in the same shape.
  import { onMount } from 'svelte';
  type Day = { id: string; label: string; times: string[] };
  let { doctor, days, addresses = [] as { id: string; title: string }[] }: { doctor: string; days: Day[]; addresses?: { id: string; title: string }[] } = $props();

  let list = $state(days.map((d) => ({ ...d, times: [...d.times] })));
  let address = $state(addresses[0]?.id ?? '');
  let day = $state(days[0]?.id ?? '');
  let time = $state('');
  let message = $state('');
  let done = $state(false);
  let current = $derived(list.find((d) => d.id === day) ?? list[0]);

  function submit() {
    if (!time) { done = false; message = 'Выберите удобное время'; return; }
    done = true;
    message = `${current.label}, ${time}. Дальше: имя, телефон и согласие на обработку данных.`;
  }
  onMount(() => {
    const p = new URLSearchParams(location.search);
    const dl = p.get('day'), t = p.get('time');
    if (!dl || !t) return;
    const d = list.find((x) => x.label === dl);
    if (!d) return;
    if (!d.times.includes(t)) d.times = [...d.times, t].sort();
    day = d.id;
    time = t;
    message = `Вы выбрали: ${d.label.toLowerCase()}, ${t}. Проверьте и нажмите «Записаться».`;
  });
</script>

<div class="bk">
  {#if addresses.length > 1}
    <fieldset class="bk-field">
      <legend>Где удобнее</legend>
      <div class="bk-row">{#each addresses as a}<label class="bk-chip" class:is-on={address === a.id}><input type="radio" name="bk-addr" value={a.id} bind:group={address} />{a.title}</label>{/each}</div>
    </fieldset>
  {:else if addresses.length === 1}
    <p class="bk-addr"><span class="bk-addr__l">Адрес</span>{addresses[0].title}</p>
  {/if}

  <fieldset class="bk-field">
    <legend>День</legend>
    <div class="bk-row">
      {#each list as d}
        <label class="bk-chip" class:is-on={day === d.id}><input type="radio" name="bk-day" value={d.id} bind:group={day} onchange={() => { time = ''; message = ''; }} />{d.label}</label>
      {/each}
    </div>
  </fieldset>

  <fieldset class="bk-field">
    <legend>Время</legend>
    <div class="bk-times">
      {#each current.times as t}
        <label class="bk-time" class:is-on={time === t}><input type="radio" name="bk-time" value={t} checked={time === t} onchange={() => { time = t; message = ''; done = false; }} />{t}</label>
      {/each}
    </div>
  </fieldset>

  <button type="button" class="c-btn c-btn--primary c-btn--big bk-submit" onclick={submit}>{time ? `Записаться на ${time}` : 'Записаться'}</button>
  <p class="bk-msg" class:is-err={!done && message === 'Выберите удобное время'} role="status" aria-live="polite">{message}</p>
  <p class="bk-note">Время здесь показано для примера, настоящее расписание откроется по кнопке ниже. Врач: {doctor}.</p>
</div>

<style>
  .bk { display: grid; gap: 18px; }
  .bk-field { border: 0; margin: 0; padding: 0; min-width: 0; }
  .bk-field legend { padding: 0; margin-bottom: 8px; font-weight: 600; font-size: 0.9375rem; }
  .bk-row { display: flex; flex-wrap: wrap; gap: 6px; }
  .bk-times { display: grid; grid-template-columns: repeat(auto-fill, minmax(4.5rem, 1fr)); gap: 6px; }
  .bk-chip, .bk-time {
    position: relative; display: inline-flex; align-items: center; justify-content: center; min-height: 44px; padding: 0 16px; border-radius: var(--c-r-chip);
    background: var(--c-bg); cursor: pointer; font-weight: 500; transition: background-color 0.15s ease, color 0.15s ease;
  }
  .bk-time { border-radius: 14px; padding: 0 8px; font-weight: 600; color: var(--c-brand); background: var(--c-brand-soft); }
  .bk-chip:hover, .bk-time:hover { background: var(--c-brand-soft-2); }
  .bk-chip input, .bk-time input { position: absolute; inset: 0; opacity: 0; margin: 0; cursor: pointer; }
  .bk-chip:has(input:focus-visible), .bk-time:has(input:focus-visible) { outline: 3px solid var(--c-focus); outline-offset: 2px; }
  .is-on, .is-on:hover { background: var(--c-brand); color: #fff; }
  .bk-addr { display: grid; margin: 0; font-weight: 600; }
  .bk-addr__l { font-size: 0.875rem; font-weight: 500; color: var(--c-muted); }
  .bk-submit { width: 100%; }
  .bk-msg { margin: 0; font-size: 0.9375rem; font-weight: 500; }
  .bk-msg:empty { position: absolute; }
  .bk-msg.is-err { color: var(--c-danger); }
  .bk-note { margin: 0; font-size: 0.8125rem; color: var(--c-muted); }
</style>
