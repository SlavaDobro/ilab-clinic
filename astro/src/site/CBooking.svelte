<script lang="ts">
  // Online booking on the doctor page: a strip of dates, times by part of the day, one button.
  // DEMO times (demoTimes in lib/data.ts): shown only while src/data/booking-widgets.json says "demo".
  // The clinic's own widget takes this place doctor by doctor, see DoctorPage.astro.
  // A time picked in the catalogue arrives as ?day=…&time=… and is preselected.
  import { onMount, tick } from 'svelte';
  let { days, dayNames, addresses = [], callHref }: { days: string[][]; dayNames: string[]; addresses?: { id: string; title: string }[]; callHref: string } = $props();

  const DAY = 86_400_000;
  // Dates depend on the visitor's «today», so they appear after mounting; until then the cells keep their size.
  let now = $state<Date | null>(null);
  let address = $state(addresses[0]?.id ?? '');
  let picked = $state<number | null>(null);
  let time = $state('');
  let message = $state('');
  let isError = $state(false);
  let strip: HTMLUListElement;
  let atStart = $state(true);
  let atEnd = $state(false);

  const msk = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('ru-RU', { timeZone: 'Europe/Moscow', ...o });
  const clock = msk({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const shortDate = msk({ day: 'numeric', month: 'short' });
  const longDate = msk({ day: 'numeric', month: 'long' });
  const weekday = msk({ weekday: 'short' });
  const at = (i: number) => new Date(now!.getTime() + i * DAY);
  const name = (i: number) => (i === 0 ? 'Сегодня' : i === 1 ? 'Завтра' : weekday.format(at(i)).replace(/^./, (c) => c.toUpperCase()));

  // Times that have already passed today are not offered.
  let list = $derived(days.map((t, i) => (i === 0 && now ? t.filter((x) => x > clock.format(now!)) : t)));
  let day = $derived(picked ?? Math.max(0, list.findIndex((t) => t.length > 0)));
  const PARTS = [
    { label: 'Утро', has: (h: number) => h < 12 },
    { label: 'День', has: (h: number) => h >= 12 && h < 17 },
    { label: 'Вечер', has: (h: number) => h >= 17 },
  ];
  let parts = $derived(PARTS.map((p) => ({ label: p.label, times: list[day].filter((t) => p.has(Number(t.slice(0, 2)))) })).filter((p) => p.times.length));
  let where = $derived(addresses.find((a) => a.id === address)?.title ?? '');
  let summary = $derived(time && now ? [`${name(day)}, ${longDate.format(at(day))}, ${time}`, where].filter(Boolean).join('. ') : '');

  const say = (text: string, error = false) => { message = text; isError = error; };
  function edges() { atStart = strip.scrollLeft < 4; atEnd = strip.scrollLeft + strip.clientWidth > strip.scrollWidth - 4; }
  function page(dir: 1 | -1) {
    strip.scrollBy({ left: dir * strip.clientWidth, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  function submit() {
    if (!time) return say('Сначала выберите время', true);
    say('Это пример: онлайн-запись ещё подключается. Чтобы записаться сейчас, позвоните или закажите звонок.');
  }

  onMount(() => {
    now = new Date();
    const p = new URLSearchParams(location.search);
    const i = dayNames.indexOf(p.get('day') ?? '');
    const t = p.get('time') ?? '';
    if (i >= 0 && /^\d\d:\d\d$/.test(t)) {
      if (list[i].includes(t)) { picked = i; time = t; }
      else say(`На ${t} записаться уже нельзя, выберите другое время.`, true);
    }
    tick().then(edges);
  });
</script>

<div class="bk">
  {#if addresses.length > 1}
    <fieldset class="bk-field bk-where">
      <legend>Где удобнее</legend>
      <div class="bk-chips">{#each addresses as a}<label class="bk-chip" class:is-on={address === a.id}><input type="radio" name="bk-addr" value={a.id} bind:group={address} />{a.title}</label>{/each}</div>
    </fieldset>
  {/if}

  <fieldset class="bk-field">
    <legend class="c-sr">День приёма</legend>
    <div class="bk-dates">
      <button type="button" class="bk-arrow" aria-label="Предыдущие дни" disabled={atStart} onclick={() => page(-1)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14 7-5 5 5 5" /></svg></button>
      <ul class="bk-strip" bind:this={strip} onscroll={edges}>
        {#each list as t, i}
          <li><label class="bk-day" class:is-on={day === i}><input type="radio" name="bk-day" value={i} checked={day === i} disabled={!t.length} onchange={() => { picked = i; time = ''; say(''); }} /><b>{now ? name(i) : '\u00a0'}</b><span>{now ? shortDate.format(at(i)).replace('.', '') : '\u00a0'}</span>{#if !t.length}<span class="c-sr">, нет времени</span>{/if}</label></li>
        {/each}
      </ul>
      <button type="button" class="bk-arrow" aria-label="Следующие дни" disabled={atEnd} onclick={() => page(1)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m10 7 5 5-5 5" /></svg></button>
    </div>
  </fieldset>

  <fieldset class="bk-field bk-parts">
    <legend class="c-sr">Время приёма</legend>
    {#each parts as p}
      <div class="bk-part" role="group" aria-label={p.label}>
        <span class="bk-part__l" aria-hidden="true">{p.label}</span>
        <div class="bk-times">{#each p.times as t}<label class="bk-time" class:is-on={time === t}><input type="radio" name="bk-time" value={t} checked={time === t} onchange={() => { time = t; say(''); }} />{t}</label>{/each}</div>
      </div>
    {/each}
  </fieldset>

  <div class="bk-go">
    <div class="bk-say">
      <p class="bk-sum">{summary || 'Выберите время приёма'}</p>
      <p class="bk-msg" class:is-err={isError} role="status">{message}</p>
    </div>
    <button type="button" class="c-btn c-btn--primary c-btn--big" onclick={submit}>{time ? `Записаться на ${time}` : 'Записаться'}</button>
  </div>
  <p class="bk-else">Нет подходящего времени? <a href={callHref}>Закажите звонок</a></p>
</div>

<style>
  .bk { display: grid; gap: 24px; min-width: 0; }
  .bk-field { border: 0; margin: 0; padding: 0; min-width: 0; }
  .bk-where legend { padding: 0; margin-bottom: 8px; font-size: 0.875rem; color: var(--c-muted); }
  .bk-chips, .bk-times { display: flex; flex-wrap: wrap; gap: 8px; }
  .bk-chip, .bk-time, .bk-day { position: relative; cursor: pointer; transition: background-color 0.15s ease-out, color 0.15s ease-out; }
  .bk-chip, .bk-time { display: inline-flex; align-items: center; justify-content: center; min-height: 44px; padding: 0 16px; border-radius: var(--c-r-chip); background: var(--c-brand-soft); color: var(--c-deep); font-weight: 600; font-variant-numeric: tabular-nums; }
  .bk-time, .bk-day { white-space: nowrap; }
  .bk-chip input, .bk-time input, .bk-day input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: inherit; }

  .bk-dates { display: grid; grid-template-columns: 44px minmax(0, 1fr) 44px; gap: 8px; }
  .bk-arrow { display: grid; place-items: center; padding: 0; border: 0; border-radius: var(--c-r-chip); background: var(--c-brand-soft); color: var(--c-deep); cursor: pointer; }
  .bk-arrow:disabled { background: var(--c-bg); color: var(--c-line-strong); cursor: default; }
  .bk-arrow svg { width: 24px; height: 24px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
  .bk-strip { list-style: none; display: grid; grid-auto-flow: column; grid-auto-columns: max((100% - 6 * 8px) / 7, 5.25rem); gap: 8px; overflow-x: auto; scroll-snap-type: x mandatory; scrollbar-width: none; overscroll-behavior-x: contain; }
  .bk-strip::-webkit-scrollbar { display: none; }
  .bk-strip li { scroll-snap-align: start; }
  .bk-day { display: grid; justify-items: center; align-content: center; min-height: 60px; padding: 6px 4px; border-radius: var(--c-r-chip); background: var(--c-surface); box-shadow: inset 0 0 0 1.5px var(--c-line); line-height: 1.3; }
  .bk-day b { font-weight: 600; }
  .bk-day span:not(.c-sr) { font-size: 0.8125rem; color: var(--c-muted); }
  .bk-day:has(input:disabled) { background: var(--c-bg); box-shadow: none; color: var(--c-muted); cursor: default; }
  .bk-day:has(input:disabled) b { font-weight: 400; }
  .bk-chip.is-on, .bk-time.is-on, .bk-day.is-on { background: var(--c-brand); color: #fff; box-shadow: none; }
  .bk-day.is-on span:not(.c-sr) { color: #fff; }
  .bk-chip:has(input:focus-visible), .bk-time:has(input:focus-visible) { outline: 3px solid var(--c-focus); outline-offset: 2px; }
  .bk-day:has(input:focus-visible) { outline: 3px solid var(--c-focus); outline-offset: -3px; }
  .bk-day:has(input:checked:focus-visible) { outline-color: #fff; outline-offset: -6px; }
  @media (hover: hover) {
    .bk-chip:not(.is-on):hover, .bk-time:not(.is-on):hover, .bk-arrow:not(:disabled):hover { background: var(--c-brand-soft-2); }
    .bk-day:not(.is-on, :has(input:disabled)):hover { background: var(--c-brand-soft); }
  }

  /* Two rows of times fit without the button below moving when another day is chosen. */
  .bk-parts { display: grid; align-content: start; gap: 12px; min-height: 100px; }
  .bk-part { display: grid; grid-template-columns: 64px minmax(0, 1fr); align-items: start; }
  .bk-part__l { line-height: 44px; font-size: 0.9375rem; color: var(--c-muted); }

  .bk-go { display: flex; align-items: center; justify-content: space-between; gap: 16px 32px; padding-top: 20px; border-top: 1px solid var(--c-line); }
  .bk-say { min-width: 0; }
  .bk-sum { margin: 0; font-size: 1.125rem; font-weight: 600; }
  .bk-msg { margin: 4px 0 0; font-size: 0.9375rem; color: var(--c-muted); }
  .bk-msg:empty { margin: 0; }
  .bk-msg.is-err { color: var(--c-danger); font-weight: 500; }
  .bk-go .c-btn { flex: none; min-width: 240px; }
  .bk-else { margin: -8px 0 0; font-size: 0.9375rem; }

  @media (max-width: 640px) {
    .bk { gap: 20px; }
    .bk-dates { display: block; margin-inline: -20px; }
    .bk-arrow { display: none; }
    /* Three days and a part of the fourth: the strip is swiped. */
    .bk-strip { grid-auto-columns: 5.25rem; padding-inline: 20px; scroll-padding-inline: 20px; }
    .bk-part { grid-template-columns: minmax(0, 1fr); gap: 4px; }
    .bk-part__l { line-height: 1.4; font-size: 0.875rem; }
    .bk-times { display: grid; grid-template-columns: repeat(auto-fill, minmax(4.25rem, 1fr)); }
    .bk-time { padding: 0 4px; }
    .bk-parts { min-height: 0; }
    .bk-go { display: grid; grid-template-columns: minmax(0, 1fr); gap: 14px; }
    .bk-go .c-btn { width: 100%; min-width: 0; }
  }
</style>
