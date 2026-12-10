<script lang="ts">
  // Direction C «Анализы»: the assistant collects a list of analyses and adds up the sum.
  // Desktop: the list on the left, a sticky receipt on the right. Phones: a compact bar that sticks above the floating assistant button.
  // The selection is kept in localStorage, so the list survives a reload.
  import { onMount } from 'svelte';
  import type { LabItem } from './labs-data';
  import { tokenize, prepare, score, markRe, marks, rub, plural } from './prices-search';

  let {
    items, cats, sets, phone, phoneHref,
  }: {
    items: LabItem[]; cats: { id: string; title: string }[]; sets: { id: string; label: string; ids: string[] }[]; phone: string; phoneHref: string;
  } = $props();

  const KEY = 'ilab-c-labs';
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

  const has = (id: string) => selected.includes(id);
  function toggle(id: string) { selected = has(id) ? selected.filter((x) => x !== id) : [...selected, id]; }
  const setOn = (s: { ids: string[] }) => s.ids.every(has);
  function toggleSet(s: { ids: string[] }) {
    selected = setOn(s) ? selected.filter((id) => !s.ids.includes(id)) : [...selected, ...s.ids.filter((id) => !has(id))];
  }
  function clear() { selected = []; }
  const setSum = (s: { ids: string[] }) => s.ids.reduce((sum, id) => sum + (byId.get(id)?.price ?? 0), 0);

  onMount(() => {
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
      <div class="c-says lb-ask__say">
        <span class="c-orb lb-orb" aria-hidden="true"><span class="c-orb__glow"></span><span class="c-orb__core"></span></span>
        <p class="c-bubble lb-ask__b">Соберу список анализов и посчитаю сумму. Отмечайте нужные, итог появится в списке.</p>
      </div>
      <div class="lb-tools">
        <label class="lb-search">
          <span class="c-sr">Найти анализ</span>
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" stroke-width="2" /><path d="m16 16 4.5 4.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" /></svg>
          <input type="search" bind:value={q} placeholder="Найти анализ, например глюкоза" autocomplete="off" spellcheck="false" enterkeyhint="search" aria-controls="lb-list" />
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
      </div>
    </div>

    <div class="lb-list" id="lb-list">
      {#if q.trim()}<p class="c-sr" role="status">{visible.length ? `Найдено: ${visible.length}` : 'Ничего не нашлось'}</p>{/if}
      {#each groups as g (g.id)}
        <fieldset class="lb-group">
          <legend class="lb-group__t">{g.title}</legend>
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
      <span class="c-orb c-orb--s" aria-hidden="true"><span class="c-orb__glow"></span><span class="c-orb__core"></span></span>
      <h2 class="lb-sum__t" id="lb-sum-t">Ваш список</h2>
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
      <span class="lb-sum__count"><span class="lb-d">Итого</span><span class="lb-m">{n} {plural(n, 'анализ', 'анализа', 'анализов')}</span></span>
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

  /* ---- the assistant line + tools ---- */
  .lb-ask { display: grid; grid-template-columns: minmax(0, 1fr); gap: 18px; min-width: 0; }
  .lb-orb { --orb: 56px; }
  .lb-ask__say { align-items: center; }
  .lb-ask__b { margin: 0; justify-self: start; font-size: clamp(1.125rem, 1rem + 0.5vw, 1.375rem); font-weight: 600; letter-spacing: -0.015em; line-height: 1.3; }
  .lb-tools { display: grid; grid-template-columns: minmax(0, 1fr); gap: 16px; padding: 18px; border-radius: var(--c-r-card); background: var(--c-surface); }
  .lb-search { position: relative; display: flex; align-items: center; border-radius: 999px; background: var(--c-bg); transition: box-shadow 0.2s ease; }
  .lb-search:focus-within { box-shadow: inset 0 0 0 2px var(--c-brand), 0 0 0 5px rgba(0, 26, 139, 0.1); }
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
    position: sticky; top: calc(var(--c-header-h) + 20px); display: grid; gap: 14px; padding: 22px; border-radius: 28px; background: var(--c-surface);
    box-shadow: 0 1px 0 rgba(16, 22, 63, 0.04), 0 30px 60px -40px rgba(0, 26, 139, 0.55);
  }
  .lb-sum__head { display: flex; align-items: center; gap: 10px; }
  .lb-sum__t { font-size: 1.25rem; }
  .lb-sum__say { margin: 0; padding: 12px 16px; border-radius: var(--c-r-bot); background: var(--c-bg); font-weight: 500; line-height: 1.4; }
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
  .lb-m { display: none; }

  @media (max-width: 1023px) {
    /* A block container, so the receipt can stick to the bottom while the list scrolls (grid areas would pin it in place). */
    .lb { display: block; }
    .lb-main { margin-bottom: 16px; }
    .lb-sum {
      position: sticky; top: auto; bottom: calc(16px + env(safe-area-inset-bottom)); z-index: 5; gap: 10px; padding: 12px 14px; border-radius: 24px;
      box-shadow: 0 0 0 1px var(--c-line), 0 20px 44px -18px rgba(16, 22, 63, 0.45);
    }
    .lb:not(.has-items) .lb-sum { display: none; }
    .lb-sum__head, .lb-sum__say, .lb-sum__list, .lb-sum__note, .lb-d { display: none; }
    .lb-m { display: inline; }
    .lb-sum__total { padding: 0 4px; border: 0; }
    .lb-sum__sum { font-size: 1.5rem; }
    .lb-sum__actions { grid-template-columns: minmax(0, 1fr) auto; }
  }
  @media (min-width: 641px) and (max-width: 1023px) {
    .lb-sum { grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 16px; padding: 10px 10px 10px 20px; border-radius: 999px; }
    .lb-sum__actions { grid-template-columns: auto auto; }
  }
  /* Phones: the floating «Спросить помощника» button lives at the bottom right, so the bar rides just above it. */
  @media (max-width: 760px) {
    .lb-sum { bottom: calc(84px + env(safe-area-inset-bottom)); }
  }
  @media (max-width: 640px) {
    .lb-sum__actions .c-btn { padding-inline: 16px; font-size: 0.9375rem; }
    .lb-orb { --orb: 40px; }
    .lb-ask__b { font-size: 1.0625rem; }
    .lb-tools { padding: 14px; border-radius: 20px; }
    .lb-sets__list { flex-wrap: nowrap; overflow-x: auto; margin-inline: -14px; padding: 2px 14px 6px; scrollbar-width: none; }
    .lb-sets__list::-webkit-scrollbar { display: none; }
    .lb-sets__list li { flex: none; }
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
    .lb-box svg { transition: none; }
  }
</style>
