<script lang="ts">
  // «Анализы»: a checklist of analyses that adds up the sum.
  // Desktop: the list on the left, a sticky receipt on the right. Phones: a compact bar that sticks above the bottom menu.
  // The selection is kept in localStorage, so the list survives a reload.
  // Each group has its own colour, like the caps of lab tubes. The receipt shows a tube rack: one tube per picked analysis,
  // in its group's colour. The rack is decoration only (hidden from screen readers) and does not say how many tubes are taken.
  import { onMount } from 'svelte';
  import { fly, fade } from 'svelte/transition';
  import { cubicOut } from 'svelte/easing';
  import type { LabItem } from './labs-data';
  import { tokenize, prepare, score, markRe, marks, rub, plural } from './prices-search';

  let {
    items, cats, sets, phone, phoneHref,
  }: {
    items: LabItem[]; cats: { id: string; title: string }[]; sets: { id: string; label: string; ids: string[] }[]; phone: string; phoneHref: string;
  } = $props();

  const KEY = 'ilab-c-labs';
  const CAP: Record<string, string> = { blood: '#7c4dff', bio: '#f0b400', horm: '#e5484d', onco: '#d6409f', inf: '#1f9d55', urine: '#2bb3c0', other: '#868fae' };
  const capOf = (cat: string) => CAP[cat] ?? CAP.other;
  const RACK = 11; // tubes that fit the receipt; the rest show as «+N»
  const SLOTS = 10; // empty places kept in the rack so it never looks bare
  let still = $state(false); // prefers-reduced-motion
  const byId = new Map(items.map((i) => [i.id, i]));
  const catTitle = new Map(cats.map((c) => [c.id, c.title]));
  const rows = items.map((i) => prepare(`${i.short} ${i.name}`, catTitle.get(i.cat) ?? ''));

  let selected = $state<string[]>([]);
  let q = $state('');
  let ready = $state(false);

  let picked = $derived(selected.map((id) => byId.get(id)).filter((x): x is LabItem => !!x));
  let total = $derived(picked.reduce((s, i) => s + i.price, 0));
  let n = $derived(picked.length);
  let say = $derived(n ? `Выбрано ${n} ${plural(n, 'анализ', 'анализа', 'анализов')}, итого ${rub(total)}` : 'Пока пусто. Отметьте анализы в списке или возьмите готовый набор.');

  let tokens = $derived(tokenize(q, ['анализ', 'анализы', 'анализа', 'сдать', 'сдача']));
  let re = $derived(markRe(tokens));
  let visible = $derived(tokens.length ? items.filter((_, k) => score(rows[k], tokens) > 0) : items);
  let groups = $derived(cats.map((c) => ({ ...c, list: visible.filter((i) => i.cat === c.id) })).filter((g) => g.list.length));
  const catCount = new Map(cats.map((c) => [c.id, items.filter((i) => i.cat === c.id).length]));
  const short = (t: string) => t.replace(/^Общий анализ и свёртываемость крови$/, 'Кровь и свёртываемость').replace(/^Антитела, инфекции и микрофлора$/, 'Инфекции и микрофлора');

  const has = (id: string) => selected.includes(id);
  function toggle(id: string) { selected = has(id) ? selected.filter((x) => x !== id) : [...selected, id]; }
  const setOn = (s: { ids: string[] }) => s.ids.every(has);
  function toggleSet(s: { ids: string[] }) {
    selected = setOn(s) ? selected.filter((id) => !s.ids.includes(id)) : [...selected, ...s.ids.filter((id) => !has(id))];
  }
  function clear() { selected = []; }
  const setSum = (s: { ids: string[] }) => s.ids.reduce((sum, id) => sum + (byId.get(id)?.price ?? 0), 0);

  onMount(() => {
    still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? '[]');
      if (Array.isArray(saved)) selected = saved.filter((id) => typeof id === 'string' && byId.has(id));
    } catch { /* storage unavailable or broken: start empty */ }
    ready = true;
  });
  $effect(() => {
    const ids = selected;
    if (!ready) return;
    try { localStorage.setItem(KEY, JSON.stringify(ids)); } catch { /* private mode: keep it in memory only */ }
  });
</script>

<div class="lb" class:has-items={n > 0}>
  <div class="lb-main">
    <div class="lb-ask">
      <div class="lb-tools">
        <label class="lb-search">
          <span class="c-sr">Найти анализ</span>
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" stroke-width="2" /><path d="m16 16 4.5 4.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" /></svg>
          <input type="search" bind:value={q} placeholder="Найти анализ" autocomplete="off" spellcheck="false" enterkeyhint="search" aria-controls="lb-list" />
        </label>
        <div class="lb-sets">
          <span class="lb-sets__t" id="lb-sets-t">Быстрые наборы</span>
          <ul class="lb-sets__list" aria-labelledby="lb-sets-t">
            {#each sets as s (s.id)}
              <li>
                <button type="button" class="c-chip lb-set" aria-pressed={setOn(s)} onclick={() => toggleSet(s)}>
                  {#if setOn(s)}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 12.5 4 4 8-9" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" /></svg>{/if}
                  {s.label}<span class="lb-set__p">{rub(setSum(s))}</span>
                </button>
              </li>
            {/each}
          </ul>
          <p class="lb-sets__note c-small c-muted">Наборы для удобства, это не назначение. Что сдавать, решает врач.</p>
        </div>
        <nav class="lb-jumps" aria-label="Разделы анализов">
          <ul>
            {#each cats as c (c.id)}
              <li><a class="lb-jump" href={`#lb-g-${c.id}`} onclick={() => (q = '')}><span class="lb-cap" style={`--cap:${capOf(c.id)}`} aria-hidden="true"></span>{short(c.title)}<span class="lb-jump__n">{catCount.get(c.id)}</span></a></li>
            {/each}
          </ul>
        </nav>
      </div>
    </div>

    <div class="lb-list" id="lb-list">
      {#if q.trim()}<p class="c-sr" role="status">{visible.length ? `Найдено: ${visible.length}` : 'Ничего не нашлось'}</p>{/if}
      {#each groups as g (g.id)}
        <fieldset class="lb-group" id={`lb-g-${g.id}`} style={`--cap:${capOf(g.id)}`}>
          <legend class="lb-group__t"><span class="lb-cap" aria-hidden="true"></span>{g.title}</legend>
          <ul class="lb-rows">
            {#each g.list as it (it.id)}
              <li>
                <label class="lb-row" class:is-on={has(it.id)}>
                  <input class="lb-check" type="checkbox" checked={has(it.id)} onchange={() => toggle(it.id)} />
                  <span class="lb-box" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m6 12.5 4 4 8-9" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" /></svg></span>
                  <span class="lb-text">
                    <span class="lb-short">{#each marks(it.short, re) as p}{#if p.m}<mark>{p.t}</mark>{:else}{p.t}{/if}{/each}</span>
                    {#if it.short !== it.name}<span class="lb-full">{it.name}</span>{/if}
                  </span>
                  <span class="lb-price">{rub(it.price)}</span>
                </label>
              </li>
            {/each}
          </ul>
        </fieldset>
      {:else}
        <div class="lb-empty">
          <p><b>Такого анализа нет в списке на сайте.</b> Здесь {items.length} {plural(items.length, 'анализ', 'анализа', 'анализов')}, в лаборатории их больше: позвоните, администратор скажет, можно ли его сдать и сколько он стоит.</p>
          <div class="lb-empty__act">
            <a class="c-btn c-btn--soft" href={phoneHref}>Позвонить: {phone}</a>
            <button type="button" class="c-btn c-btn--line" onclick={() => (q = '')}>Показать все анализы</button>
          </div>
        </div>
      {/each}
    </div>
  </div>

  <!-- One live region for screen readers; the visual receipt below changes layout between desktop and phone. -->
  <p class="c-sr" role="status" aria-live="polite">{ready ? say : ''}</p>

  <aside class="lb-sum" aria-labelledby="lb-sum-t">
    <div class="lb-sum__head">
      <h2 class="lb-sum__t" id="lb-sum-t">Ваш список</h2>
    </div>
    <div class="lb-rack" aria-hidden="true">
      {#each picked.slice(0, RACK) as it (it.id)}
        <span class="lb-tube" style={`--cap:${capOf(it.cat)}`} in:fly={{ y: -22, duration: still ? 0 : 260, easing: cubicOut }} out:fade={{ duration: still ? 0 : 120 }}></span>
      {/each}
      {#each { length: Math.max(0, SLOTS - n) } as _, k (k)}<span class="lb-tube lb-tube--empty"></span>{/each}
      {#if n > RACK}<span class="lb-rack__more">+{n - RACK}</span>{/if}
    </div>
    <p class="lb-sum__say">{say}</p>
    {#if n}
      <ul class="lb-sum__list">
        {#each picked as it (it.id)}
          <li>
            <span class="lb-sum__name">{it.short}</span>
            <span class="lb-sum__price">{rub(it.price)}</span>
            <button type="button" class="lb-sum__rm" onclick={() => toggle(it.id)} aria-label={`Убрать из списка: ${it.short}`}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7 7 17" stroke="currentColor" stroke-width="2" stroke-linecap="round" /></svg></button>
          </li>
        {/each}
      </ul>
    {/if}
    <div class="lb-sum__total">
      <span class="lb-sum__count"><span class="lb-d">Итого</span><span class="lb-m">{n} {plural(n, 'анализ', 'анализа', 'анализов')}</span><span class="lb-mcaps" aria-hidden="true">{#each picked.slice(0, 8) as it (it.id)}<i style={`--cap:${capOf(it.cat)}`}></i>{/each}</span></span>
      <b class="lb-sum__sum">{rub(total)}</b>
    </div>
    <div class="lb-sum__actions">
      <a class="c-btn c-btn--primary lb-sum__book" href={phoneHref}>Записаться на сдачу</a>
      <button type="button" class="c-btn c-btn--line lb-sum__clear" onclick={clear} disabled={!n}>Очистить</button>
    </div>
    <p class="lb-sum__note c-small c-muted">Запись по телефону {phone}. Цены справочные, точную стоимость уточняйте у администратора.</p>
  </aside>
</div>

<style>
  .lb { display: grid; grid-template-columns: minmax(0, 1fr) 380px; gap: clamp(20px, 3vw, 40px); align-items: start; }
  .lb-main { display: grid; gap: 20px; min-width: 0; }

  /* ---- search and ready sets ---- */
  .lb-ask { display: grid; grid-template-columns: minmax(0, 1fr); gap: 18px; min-width: 0; }
  .lb-tools { display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; padding: 18px; border-radius: var(--c-r-card); background: var(--c-surface); }
  .lb-search { position: relative; display: flex; align-items: center; border-radius: var(--c-r-field); background: var(--c-surface); box-shadow: inset 0 0 0 1.5px var(--c-line-strong); transition: box-shadow 0.15s ease-out; }
  .lb-search:focus-within { box-shadow: inset 0 0 0 2px var(--c-brand); }
  .lb-search svg { position: absolute; left: 18px; width: 20px; height: 20px; color: var(--c-muted); pointer-events: none; }
  .lb-search input { flex: 1; min-width: 0; min-height: 52px; padding: 0 20px 0 48px; border: 0; background: transparent; font-size: 1.0625rem; -webkit-appearance: none; appearance: none; }
  .lb-search input::placeholder { color: var(--c-muted); opacity: 1; }
  .lb-search input:focus-visible { outline: none; }
  .lb-sets { display: grid; grid-template-columns: minmax(0, 1fr); gap: 8px; min-width: 0; }
  .lb-sets__t { font-size: 0.875rem; font-weight: 600; }
  .lb-sets__list { list-style: none; display: flex; flex-wrap: wrap; gap: 8px; }
  .lb-set svg { width: 18px; height: 18px; margin-left: -4px; }
  .lb-set__p { font-size: 0.8125rem; color: var(--c-muted); font-weight: 500; }
  .lb-set[aria-pressed='true'] .lb-set__p { color: #dfe3ff; }
  .lb-sets__note { margin: 0; }

  /* ---- group colours (tube caps) and jumps to the groups ---- */
  .lb-cap { display: inline-block; flex: none; width: 10px; height: 14px; border-radius: 3px 3px 5px 5px; background: var(--cap); box-shadow: inset 0 -4px 0 rgba(0, 0, 0, 0.14); }
  .lb-jumps ul { list-style: none; display: flex; flex-wrap: wrap; gap: 6px 8px; }
  .lb-jump { display: inline-flex; align-items: center; gap: 8px; min-height: 40px; padding: 0 12px; border-radius: var(--c-r-chip); background: var(--c-bg); color: var(--c-ink) !important; font-size: 0.875rem; font-weight: 500; text-decoration: none; white-space: nowrap; transition: background-color 0.15s ease-out; }
  @media (hover: hover) and (pointer: fine) { .lb-jump:hover { background: var(--c-brand-soft); } }
  .lb-jump__n { color: var(--c-muted); font-size: 0.8125rem; font-variant-numeric: tabular-nums; }
  .lb-group { scroll-margin-top: calc(var(--c-header-h) + 16px); }
  .lb-group__t { display: flex; align-items: center; gap: 10px; }

  /* ---- the checklist ---- */
  .lb-list { display: grid; gap: 16px; }
  .lb-group { margin: 0; padding: 14px 18px 8px; border: 0; border-radius: var(--c-r-card); background: var(--c-surface); min-width: 0; }
  .lb-group__t { float: left; width: 100%; padding: 0 4px 6px; font-size: 0.875rem; font-weight: 600; color: var(--c-muted); }
  .lb-rows { clear: both; list-style: none; display: grid; }
  .lb-rows li + li { border-top: 1px solid var(--c-line); }
  .lb-row { position: relative; display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: 14px; align-items: center; min-height: 60px; padding: 10px 8px; margin-inline: -4px; border-radius: 14px; cursor: pointer; transition: background-color 0.15s ease; }
  .lb-row:hover { background: var(--c-bg); }
  .lb-row.is-on { background: var(--c-brand-soft); }
  .lb-check { position: absolute; opacity: 0; width: 1px; height: 1px; }
  .lb-box { display: grid; place-items: center; width: 26px; height: 26px; border-radius: 8px; background: var(--c-surface); box-shadow: inset 0 0 0 2px var(--c-line-strong); color: #fff; transition: background-color 0.15s ease, box-shadow 0.15s ease; }
  .lb-box svg { width: 18px; height: 18px; opacity: 0; transform: scale(0.6); transition: opacity 0.15s ease, transform 0.2s var(--c-ease); }
  .lb-check:checked + .lb-box { background: var(--c-brand); box-shadow: none; }
  .lb-check:checked + .lb-box svg { opacity: 1; transform: none; }
  .lb-check:focus-visible + .lb-box { outline: 3px solid var(--c-focus); outline-offset: 3px; }
  .lb-text { display: grid; gap: 2px; min-width: 0; }
  .lb-short { font-weight: 600; line-height: 1.3; }
  .lb-short mark { background: linear-gradient(transparent 58%, #ffd6ad 58%); color: inherit; }
  .lb-full { font-size: 0.8125rem; line-height: 1.35; color: var(--c-muted); overflow-wrap: anywhere; }
  .lb-price { font-weight: 600; white-space: nowrap; font-variant-numeric: tabular-nums; }
  .lb-empty { display: grid; gap: 14px; padding: 22px; border-radius: var(--c-r-card); background: var(--c-surface); }
  .lb-empty p { margin: 0; }
  .lb-empty__act { display: flex; flex-wrap: wrap; gap: 8px; }

  /* ---- the receipt ---- */
  .lb-sum {
    position: sticky; top: calc(var(--c-header-h) + 20px); display: grid; gap: 14px; padding: 22px; border-radius: var(--c-r-card); background: var(--c-surface);
  }
  .lb-sum__head { display: flex; align-items: center; gap: 10px; }

  /* The receipt reads like a lab requisition slip: a tube rack on top, a torn edge at the bottom. */
  @media (min-width: 1024px) {
    .lb-sum {
      --z: 9px; padding-bottom: calc(22px + var(--z));
      mask: linear-gradient(#000 0 0) top / 100% calc(100% - var(--z)) no-repeat, conic-gradient(from -45deg at bottom, #0000, #000 1deg 89deg, #0000 90deg) bottom / calc(2 * var(--z)) var(--z) repeat-x;
      border-bottom-left-radius: 0; border-bottom-right-radius: 0;
    }
  }
  .lb-rack { position: relative; display: flex; align-items: flex-end; gap: 7px; height: 84px; padding: 0 12px 10px; overflow: hidden; }
  .lb-rack::after { content: ''; position: absolute; left: 0; right: 0; bottom: 0; height: 6px; border-radius: 3px; background: var(--c-line); }
  .lb-rack::before { content: ''; position: absolute; z-index: 1; left: 4px; right: 4px; bottom: 20px; height: 10px; border-radius: 3px; background: #e3e8f5; box-shadow: 0 1px 0 #cfd6e8; }
  .lb-tube { position: relative; flex: none; width: 20px; height: 66px; border-radius: 3px 3px 8px 8px; background: linear-gradient(to top, color-mix(in oklab, var(--cap) 28%, #fff) 0 52%, #fff 52%); box-shadow: inset 0 0 0 1.5px #c9d1e6; }
  .lb-tube::before { content: ''; position: absolute; left: -2px; right: -2px; top: -3px; height: 15px; border-radius: 4px; background: var(--cap); box-shadow: inset 0 -4px 0 rgba(0, 0, 0, 0.14); }
  .lb-tube--empty { background: #fff; }
  .lb-tube--empty::before { background: #e3e8f5; box-shadow: none; }
  .lb-rack__more { position: relative; z-index: 2; align-self: center; margin-left: 2px; font-size: 0.875rem; font-weight: 600; color: var(--c-muted); font-variant-numeric: tabular-nums; }
  .lb-sum__t { font-size: 1.25rem; }
  .lb-sum__say { margin: 0; padding: 12px 16px; border-radius: var(--c-r-card); background: var(--c-bg); font-weight: 500; line-height: 1.4; }
  .lb-sum__list { list-style: none; display: grid; max-height: min(40vh, 360px); overflow: auto; overscroll-behavior: contain; margin-inline: -6px; padding-inline: 6px; }
  .lb-sum__list li { display: grid; grid-template-columns: minmax(0, 1fr) auto auto; align-items: center; gap: 8px; min-height: 44px; border-bottom: 1px solid var(--c-line); }
  .lb-sum__name { font-size: 0.9375rem; line-height: 1.3; }
  .lb-sum__price { font-size: 0.9375rem; font-weight: 600; white-space: nowrap; font-variant-numeric: tabular-nums; }
  .lb-sum__rm { display: grid; place-items: center; width: 44px; height: 44px; margin-right: -10px; border: 0; border-radius: 50%; background: none; color: var(--c-muted); cursor: pointer; }
  .lb-sum__rm:hover { background: var(--c-bg); color: var(--c-ink); }
  .lb-sum__rm svg { width: 18px; height: 18px; }
  .lb-sum__total { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; padding-top: 6px; border-top: 2px dashed var(--c-line-strong); }
  .lb-sum__count { font-weight: 600; color: var(--c-muted); }
  .lb-sum__sum { font-size: clamp(1.75rem, 1.4rem + 1vw, 2.25rem); font-weight: 700; letter-spacing: -0.03em; color: var(--c-brand); font-variant-numeric: tabular-nums; white-space: nowrap; }
  .lb-sum__actions { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 8px; }
  .lb-sum__clear:disabled { opacity: 0.5; cursor: not-allowed; }
  .lb-sum__note { margin: 0; }
  .lb-m, .lb-mcaps { display: none; }
  .lb-mcaps { gap: 3px; margin-left: 10px; vertical-align: -1px; }
  .lb-mcaps i { width: 8px; height: 11px; border-radius: 2px 2px 4px 4px; background: var(--cap); box-shadow: inset 0 -3px 0 rgba(0, 0, 0, 0.14); }

  @media (max-width: 1023px) {
    /* A block container, so the receipt can stick to the bottom while the list scrolls (grid areas would pin it in place). */
    .lb { display: block; }
    .lb-main { margin-bottom: 16px; }
    .lb-sum {
      position: sticky; top: auto; bottom: calc(16px + env(safe-area-inset-bottom)); z-index: 5; gap: 10px; padding: 12px 14px; border-radius: var(--c-r-card);
      box-shadow: 0 0 0 1px var(--c-line), 0 20px 44px -18px rgba(16, 22, 63, 0.45);
    }
    .lb:not(.has-items) .lb-sum { display: none; }
    .lb-sum__head, .lb-sum__say, .lb-sum__list, .lb-sum__note, .lb-d, .lb-rack { display: none; }
    .lb-m { display: inline; }
    .lb-mcaps { display: inline-flex; }
    .lb-sum__total { padding: 0 4px; border: 0; }
    .lb-sum__sum { font-size: 1.5rem; }
    .lb-sum__actions { grid-template-columns: minmax(0, 1fr) auto; }
  }
  @media (min-width: 641px) and (max-width: 1023px) {
    .lb-sum { grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 16px; padding: 10px 10px 10px 20px; border-radius: var(--c-r-chip); }
    .lb-sum__actions { grid-template-columns: auto auto; }
  }
  /* Phones: the bar rides just above the bottom menu. */
  @media (max-width: 760px) {
    .lb-sum { bottom: calc(84px + env(safe-area-inset-bottom)); }
  }
  @media (max-width: 640px) {
    .lb-sum__actions .c-btn { padding-inline: 16px; font-size: 0.9375rem; }
      .lb-tools { padding: 14px; border-radius: 20px; }
    .lb-sets__list { flex-wrap: nowrap; overflow-x: auto; margin-inline: -14px; padding: 2px 14px 6px; scrollbar-width: none; }
    .lb-sets__list::-webkit-scrollbar { display: none; }
    .lb-sets__list li { flex: none; }
    .lb-jumps ul { flex-wrap: nowrap; overflow-x: auto; margin-inline: -14px; padding: 2px 14px 6px; scrollbar-width: none; }
    .lb-jumps ul::-webkit-scrollbar { display: none; }
    .lb-jumps li { flex: none; }
    .lb-group { padding: 12px 12px 6px; border-radius: 20px; }
    .lb-row { gap: 12px; padding: 10px 6px; }
    .lb-full { font-size: 0.75rem; }
  }
  @media (max-width: 360px) {
    .lb-row { grid-template-columns: auto minmax(0, 1fr); }
    .lb-price { grid-column: 2; }
    .lb-sum__actions .c-btn { padding-inline: 14px; }
  }
  @media (prefers-reduced-motion: reduce) {
    .lb-box svg, .lb-jump { transition: none; }
  }
</style>
