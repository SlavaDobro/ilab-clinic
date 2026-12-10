<script lang="ts">
  // Direction C, «Услуги и отделения»: the assistant finds a service or a complaint among the clinic's services
  // and answers with the matching departments. Rule-based in the mock-up; the full list below works without JS.
  import { onMount } from 'svelte';
  import { fly } from 'svelte/transition';
  import { cubicOut } from 'svelte/easing';
  import { makeSearch, type SvcRow, type DeptRow, type Hint } from './services-search';

  let { rows, depts, hints, total }: { rows: SvcRow[]; depts: DeptRow[]; hints: Hint[]; total: number } = $props();

  const search = makeSearch(rows, depts, hints);
  const byId = new Map(depts.map((d) => [d.id, d]));
  const PER_DEPT = 4;
  const MAX_DEPTS = 6;
  const EXAMPLES = ['МРТ колена', 'Болит горло', 'Брекеты', 'УЗИ щитовидной железы', 'Справка в бассейн'];

  let q = $state('');
  let reduce = $state(true);
  let input: HTMLInputElement;
  let res = $derived(q.trim().length >= 2 ? search(q) : null);
  let shownGroups = $derived(res ? res.groups.slice(0, MAX_DEPTS) : []);

  const plural = (n: number, one: string, few: string, many: string) => {
    const m10 = n % 10, m100 = n % 100;
    return m10 === 1 && m100 !== 11 ? one : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? few : many;
  };
  let summary = $derived.by(() => {
    if (!res) return '';
    if (!res.total) return res.hint ? 'Такой услуги в списке нет, но подскажу, с чего начать.' : 'Не нашёл такой услуги. Попробуйте другими словами или позвоните, администратор подскажет.';
    const n = res.total, k = res.groups.length;
    const head = res.exact ? 'Нашёл' : 'Точного совпадения нет. Похожее:';
    return `${head} ${n} ${plural(n, 'услугу', 'услуги', 'услуг')} в ${k} ${plural(k, 'отделении', 'отделениях', 'отделениях')}.`;
  });

  function example(t: string) { q = t; input?.focus(); }
  onMount(() => {
    reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const p = new URLSearchParams(location.search).get('q');
    if (p) q = p;
  });
</script>

<div class="sa">
  <div class="sa-ask">
    <label class="sa-label" for="sa-input">
      <span class="c-orb c-orb--s" aria-hidden="true"><span class="c-orb__glow"></span><span class="c-orb__core"></span></span>
      <span>Что нужно? Напишите услугу или жалобу</span>
    </label>
    <div class="sa-field">
      <svg class="sa-field__icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" stroke-width="2" /><path d="m16 16 4.5 4.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" /></svg>
      <input id="sa-input" type="search" bind:this={input} bind:value={q} placeholder="Например: МРТ колена или болит горло" autocomplete="off" enterkeyhint="search"
        aria-describedby="sa-status" onkeydown={(e) => e.key === 'Escape' && (q = '')} />
      {#if q}<button type="button" class="sa-clear" onclick={() => { q = ''; input.focus(); }} aria-label="Очистить поиск"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round" /></svg></button>{/if}
    </div>
    {#if !res}
      <div class="sa-examples"><span class="c-muted">Например:</span>{#each EXAMPLES as e}<button type="button" class="c-chip" onclick={() => example(e)}>{e}</button>{/each}</div>
    {/if}

    <div class="sa-answer" class:is-on={!!res}>
      <span class="c-orb c-orb--s sa-answer__orb" aria-hidden="true"><span class="c-orb__glow"></span><span class="c-orb__core"></span></span>
      <div class="sa-answer__b" class:c-bubble={!!res}>
        <p class="sa-summary" id="sa-status" role="status" aria-live="polite">{summary}</p>
        {#if res?.hint}
          {@const hd = byId.get(res.hint.dept)}
          {#if hd}
            <p class="sa-hint">Обычно с такой жалобой начинают с приёма: <b>{res.hint.nom.toLowerCase()}</b>. Это отделение <a href={hd.href}>«{hd.name}»</a>. Подсказка, не диагноз.</p>
          {/if}
        {/if}
        {#if shownGroups.length}
          <ul class="sa-groups">
            {#each shownGroups as g (g.dept)}
              {@const d = byId.get(g.dept)}
              {#if d}
                <li class="sa-group" in:fly={{ y: 6, duration: reduce ? 0 : 200, easing: cubicOut }}>
                  <a class="sa-dept" href={d.href}>
                    <span class="sa-dept__name">{d.name}</span>
                    <span class="sa-dept__n c-num">{g.list.length} {plural(g.list.length, 'услуга', 'услуги', 'услуг')}</span>
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13m-5-5 5 5-5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /></svg>
                  </a>
                  <ul class="sa-svcs">
                    {#each g.list.slice(0, PER_DEPT) as t}<li><a href={`${d.href}#services`}>{t}</a></li>{/each}
                    {#if g.list.length > PER_DEPT}<li class="sa-more"><a href={`${d.href}#services`}>и ещё {g.list.length - PER_DEPT}<span class="c-sr"> в отделении «{d.name}»</span></a></li>{/if}
                  </ul>
                </li>
              {/if}
            {/each}
          </ul>
          {#if res && res.groups.length > MAX_DEPTS}<p class="c-small c-muted sa-rest">Ещё {res.groups.length - MAX_DEPTS} {plural(res.groups.length - MAX_DEPTS, 'отделение', 'отделения', 'отделений')}: уточните запрос.</p>{/if}
        {/if}
        {#if res && !res.total}
          <p class="sa-call">Администратор подскажет по телефону: <a href="tel:+78314205555">+7 (831) 420-55-55</a></p>
        {/if}
      </div>
    </div>
    <p class="c-honest">В макете поиск по {total} {plural(total, 'услуге', 'услугам', 'услугам')} работает по правилам. На сайте — ИИ-помощник клиники.</p>
  </div>
</div>

<style>
  .sa-ask { display: grid; grid-template-columns: minmax(0, 1fr); gap: 14px; padding: clamp(18px, 2.5vw, 32px); border-radius: 36px; background: var(--c-surface); box-shadow: 0 40px 80px -60px rgba(0, 26, 139, 0.6); }
  .sa-label { display: flex; align-items: center; gap: 12px; font-size: clamp(1.25rem, 1rem + 1vw, 1.75rem); font-weight: 600; letter-spacing: -0.02em; line-height: 1.2; }
  .sa-field { position: relative; display: flex; align-items: center; border-radius: var(--c-r-field); background: var(--c-bg); transition: box-shadow 0.2s ease; }
  .sa-field:focus-within { box-shadow: inset 0 0 0 2px var(--c-brand), 0 0 0 6px rgba(0, 26, 139, 0.1); }
  .sa-field__icon { position: absolute; left: 22px; width: 22px; height: 22px; color: var(--c-muted); pointer-events: none; }
  .sa-field input { flex: 1; min-width: 0; min-height: 68px; padding: 0 60px 0 56px; border: 0; background: transparent; font-size: clamp(1.0625rem, 0.95rem + 0.5vw, 1.375rem); font-weight: 500; appearance: none; }
  .sa-field input::-webkit-search-cancel-button { display: none; }
  .sa-field input::placeholder { color: var(--c-muted); opacity: 1; }
  .sa-field input:focus-visible { outline: none; }
  .sa-clear { position: absolute; right: 12px; display: grid; place-items: center; width: 44px; height: 44px; border: 0; border-radius: 50%; background: var(--c-surface); cursor: pointer; }
  .sa-clear svg { width: 18px; height: 18px; }
  .sa-examples { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }

  .sa-answer { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 14px; align-items: start; }
  .sa-answer:not(.is-on) { display: block; }
  .sa-answer:not(.is-on) .sa-answer__orb { display: none; }
  .sa-answer__b { min-width: 0; }
  .sa-answer.is-on .sa-answer__b { background: var(--c-bg); box-shadow: none; }
  .sa-summary { margin: 0; font-size: 1.125rem; font-weight: 600; }
  .sa-summary:empty { display: none; }
  .sa-hint { margin: 10px 0 0; max-width: 62ch; }
  .sa-call { margin: 8px 0 0; }
  .sa-groups { list-style: none; display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 300px), 1fr)); gap: 12px; margin-top: 16px; }
  .sa-group { display: grid; align-content: start; gap: 4px; padding: 6px 18px 14px; border-radius: 20px; background: var(--c-surface); }
  .sa-dept { display: grid; grid-template-columns: minmax(0, 1fr) auto 20px; align-items: center; gap: 10px; min-height: 52px; color: var(--c-ink) !important; text-decoration: none !important; border-bottom: 1px solid var(--c-line); }
  .sa-dept__name { font-weight: 600; font-size: 1.0625rem; line-height: 1.25; }
  .sa-dept__n { font-size: 0.875rem; color: var(--c-muted); white-space: nowrap; }
  .sa-dept svg { width: 20px; height: 20px; color: var(--c-brand); transition: transform 0.2s var(--c-ease); }
  .sa-dept:hover .sa-dept__name { color: var(--c-brand); text-decoration: underline; text-underline-offset: 0.18em; }
  .sa-dept:hover svg { transform: translateX(3px); }
  .sa-svcs { list-style: none; display: grid; padding-top: 4px; }
  .sa-svcs a { display: flex; align-items: center; min-height: 36px; padding-block: 4px; font-size: 0.9375rem; line-height: 1.3; color: var(--c-ink); text-decoration: none; }
  .sa-svcs a:hover { color: var(--c-brand); text-decoration: underline; }
  .sa-more a { color: var(--c-brand); font-weight: 600; }
  .sa-rest { margin: 10px 0 0; }
  @media (prefers-reduced-motion: reduce) { .sa-dept svg { transition: none; } }
  @media (max-width: 640px) {
    .sa-ask { border-radius: 28px; padding: 16px; }
    .sa-label { font-size: 1.1875rem; }
    .sa-field input { min-height: 60px; padding: 0 54px 0 48px; }
    .sa-field__icon { left: 16px; }
    .sa-answer.is-on { grid-template-columns: minmax(0, 1fr); }
    .sa-answer__orb { display: none; }
    .sa-answer.is-on .sa-answer__b { padding: 14px; }
    .sa-group { padding: 4px 14px 10px; }
    .sa-svcs a { min-height: 44px; }
  }
</style>
