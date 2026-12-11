<script lang="ts">
  // «Услуги и цены», the price half: the search asks what service you need and answers with a price range.
  // Idle (no query, no department) the page shows the department catalogue that sits after this island;
  // as soon as you search, tap a popular price or a card's «Цены», the catalogue hides (html[data-prices]) and the
  // matching lines of the price lists show here, grouped by department → section. «Все услуги» goes back.
  import { onMount, tick } from 'svelte';
  import { tokenize, prepare, score, markRe, marks, rub, plural, norm } from './prices-search';

  let {
    raw, deptHref, labsHref, labsId, phone, phoneHref,
  }: { raw: string; deptHref: string; labsHref: string; labsId: string; phone: string; phoneHref: string } = $props();

  type Item = { i: number; n: string; p: number | null; f: number; t: string; s: number };
  type Section = { title: string };
  type Dept = { id: string; name: string; items: Item[]; order: number };

  // ---- unpack the compact catalogue ----
  const sections: Section[] = [];
  const depts: Dept[] = [];
  const flat: Item[] = [];
  const rows: ReturnType<typeof prepare>[] = [];
  {
    let dept: Dept | null = null;
    for (const line of raw.split('\n')) {
      if (line.startsWith('#')) {
        const [id, name] = line.slice(1).split('\t');
        dept = { id, name, items: [], order: depts.length };
        depts.push(dept);
      } else if (line.startsWith('§')) {
        sections.push({ title: line.slice(1) });
      } else if (dept) {
        const [n, p, f, t = ''] = line.split('\t');
        const it: Item = { i: flat.length, n, p: p === '' ? null : +p, f: +f, t, s: sections.length - 1 };
        dept.items.push(it);
        flat.push(it);
        // Section titles help ("УЗИ", "Рентгенология"); department names are too broad, except "анализ" for the lab list.
        rows.push(prepare(n, sections[it.s].title + (dept.id === labsId ? ' анализ' : '')));
      }
    }
  }
  const deptOf = new Map(depts.flatMap((d) => d.items.map((it) => [it.i, d] as const)));
  const href = (id: string) => deptHref.replace('__ID__', id);

  let q = $state('');
  let dept = $state('');
  let input: HTMLInputElement | undefined = $state();

  let tokens = $derived(tokenize(q));
  let priceMode = $derived(!!q.trim() || !!dept);
  $effect(() => { document.documentElement.toggleAttribute('data-prices', priceMode); });
  let ask: HTMLFormElement | undefined = $state();
  /** After switching views, bring the top of the search card into view (only if it is scrolled away). */
  async function toTop() {
    await tick();
    if (ask && ask.getBoundingClientRect().top < 0)
      ask.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  function back() { q = ''; dept = ''; sync(); toTop(); }
  let re = $derived(markRe(tokens));
  /** item index → score; null when there is no query. */
  let hits = $derived.by(() => {
    if (!tokens.length) return null;
    const m = new Map<number, number>();
    for (let i = 0; i < rows.length; i++) { const s = score(rows[i], tokens); if (s) m.set(i, s); }
    return m;
  });

  let counts = $derived(new Map(depts.map((d) => [d.id, hits ? d.items.reduce((n, it) => n + (hits!.has(it.i) ? 1 : 0), 0) : d.items.length])));
  let totalHits = $derived(hits ? hits.size : flat.length);

  type Block = { s: number; cont: boolean; items: Item[] };
  function blocks(items: Item[], prevSection = -1): Block[] {
    const out: Block[] = [];
    for (const it of items) {
      const last = out.at(-1);
      if (last && last.s === it.s) last.items.push(it);
      else out.push({ s: it.s, cont: !out.length && it.s === prevSection, items: [it] });
    }
    return out;
  }

  let view = $derived.by(() => {
    const out: { d: Dept; n: number; shown: Block[]; rest: Block[]; best: number }[] = [];
    for (const d of depts) {
      if (dept && d.id !== dept) continue;
      const items = hits ? d.items.filter((it) => hits!.has(it.i)) : d.items;
      if (!items.length) continue;
      const limit = dept ? Infinity : hits ? 8 : 5;
      const shown = items.slice(0, limit);
      const rest = items.slice(limit);
      const best = hits ? Math.max(...items.map((it) => hits!.get(it.i)!)) : 0;
      out.push({ d, n: items.length, shown: blocks(shown), rest: blocks(rest, shown.at(-1)?.s), best });
    }
    if (hits) out.sort((a, b) => b.best - a.best || a.d.order - b.d.order);
    return out;
  });

  /** The assistant's answer, also read out by screen readers. */
  type Answer = { text: string; range?: string; after?: string; widen?: boolean; call?: boolean };
  let answer = $derived.by((): Answer => {
    const dName = dept ? (depts.find((d) => d.id === dept)?.name ?? '') : '';
    if (!hits && !dept) return { text: `В прайсе ${flat.length} ${plural(flat.length, 'позиция', 'позиции', 'позиций')} в ${depts.length} отделениях. Напишите, что ищете, или выберите направление ниже.` };
    const scope = view.flatMap((g) => (hits ? g.d.items.filter((it) => hits!.has(it.i)) : g.d.items));
    const n = scope.length;
    if (!n) {
      if (dept && hits && hits.size) return { text: `В разделе «${dName}» такого нет, а во всех отделениях есть ${hits.size} ${plural(hits.size, 'позицию', 'позиции', 'позиций')}.`, widen: true };
      return { text: `«${q.trim()}» в прайсе нет. Попробуйте короче или другим словом, например «МРТ» или «приём». Или позвоните, администратор подскажет.`, call: true };
    }
    const head = hits
      ? `Найдено: ${n} ${plural(n, 'позиция', 'позиции', 'позиций')}${dept ? ` в разделе «${dName}»` : ''}`
      : `В разделе «${dName}» ${n} ${plural(n, 'позиция', 'позиции', 'позиций')}`;
    const paid = scope.filter((it) => it.p != null && it.p > 0);
    const free = scope.filter((it) => it.p === 0).length;
    if (!paid.length) return { text: free ? `${head}, ${n === 1 ? 'это' : 'все'} бесплатно.` : `${head}.` };
    const min = Math.min(...paid.map((it) => it.p!));
    const max = Math.max(...paid.map((it) => it.p!));
    const minFrom = paid.some((it) => it.p === min && it.f & 1);
    const freeTail = free ? `; ${free} — бесплатно.` : '.';
    if (n === 1) return { text: `${head}: `, range: `${minFrom ? 'от ' : ''}${rub(min)}`, after: '.' };
    if (min === max && !free) return { text: `${head}, все по `, range: rub(min), after: '.' };
    return { text: `${head}, `, range: `от ${rub(min)} до ${rub(max)}`, after: freeTail };
  });

  function setQuery(v: string) { q = v; sync(); }
  function setDept(id: string) { dept = id; sync(); }
  function clear() { q = ''; sync(); input?.focus(); }
  function sync() {
    if (typeof history === 'undefined') return;
    const p = new URLSearchParams(location.search);
    if (q.trim()) p.set('q', q.trim()); else p.delete('q');
    if (dept) p.set('dept', dept); else p.delete('dept');
    const s = p.toString();
    history.replaceState(history.state, '', location.pathname + (s ? '?' + s : '') + location.hash);
  }

  onMount(() => {
    // «/» jumps to the search, as on many modern sites; ignored while typing anywhere else.
    const onKey = (e: KeyboardEvent) => {
      const el = document.activeElement as HTMLElement | null;
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || el?.closest('input, textarea, select, [contenteditable]')) return;
      e.preventDefault();
      input?.focus();
    };
    addEventListener('keydown', onKey);
    // A department card's «Цены» link (outside this island) opens that department's price list here.
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement | null)?.closest<HTMLAnchorElement>('a[data-prices-dept]');
      if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const id = a.dataset.pricesDept!;
      if (!depts.some((d) => d.id === id)) return;
      e.preventDefault();
      q = ''; dept = id; sync(); toTop();
    };
    document.addEventListener('click', onClick);
    const p = new URLSearchParams(location.search);
    q = p.get('q') ?? '';
    const d = p.get('dept');
    if (d && depts.some((x) => x.id === d)) dept = d;
    return () => { removeEventListener('keydown', onKey); document.removeEventListener('click', onClick); };
  });

  // Price tags for what people ask most. A tag is a search plus, where needed, a department (so «УЗИ» does not pick up
  // ultrasonic tooth cleaning). Its price is the lowest among the lines that very search finds, so the tag and the
  // answer after a tap always agree and nothing on a tag is typed by hand; a tag with no matches is skipped.
  const POPULAR: { label: string; dept?: string }[] = [
    { label: 'Приём терапевта', dept: 'poliklinicheskoe-otdelenie' },
    { label: 'МРТ', dept: 'diagnosticheskoe-otdelenie' },
    { label: 'УЗИ', dept: 'diagnosticheskoe-otdelenie' },
    { label: 'ЭКГ' },
    { label: 'Анализ крови', dept: labsId },
    { label: 'Приём гинеколога', dept: 'woman' },
  ];
  const tags = POPULAR.filter((t) => !t.dept || depts.some((d) => d.id === t.dept)).map((t) => {
    const tok = tokenize(t.label);
    const found = flat.filter((it) => (!t.dept || deptOf.get(it.i)?.id === t.dept) && score(rows[it.i], tok) > 0);
    const paid = found.filter((it) => it.p != null && it.p > 0).map((it) => it.p!);
    return { ...t, dept: t.dept ?? '', n: found.length, min: paid.length ? Math.min(...paid) : null, max: paid.length ? Math.max(...paid) : null };
  }).filter((t) => t.n && t.min != null);
  // One logarithmic scale for all cards, so the bars compare: ЭКГ sits on the left, МРТ on the right.
  const lo = Math.log(Math.min(...tags.map((t) => t.min!)));
  const hi = Math.log(Math.max(...tags.map((t) => t.max!)));
  const pos = (v: number) => (hi > lo ? (Math.log(v) - lo) / (hi - lo) : 0) * 100;
  function pick(t: (typeof tags)[number], on: boolean) {
    if (on) { q = ''; dept = ''; } else { q = t.label; dept = t.dept; }
    sync();
  }
  const priceText = (it: Item) => (it.p == null ? it.t : it.p === 0 ? 'Бесплатно' : rub(it.p));
</script>

<div class="pa">
  <form class="pa-ask" bind:this={ask} role="search" aria-label="Поиск по ценам" onsubmit={(e) => { e.preventDefault(); input?.blur(); }}>
    <label class="c-sr" for="pa-q">Найти услугу и цену</label>
    <div class="pa-field">
      <svg class="pa-field__icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" stroke-width="2" /><path d="m16 16 4.5 4.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" /></svg>
      <input id="pa-q" type="search" bind:this={input} value={q} oninput={(e) => setQuery((e.currentTarget as HTMLInputElement).value)}
        placeholder="Найти услугу" autocomplete="off" spellcheck="false" enterkeyhint="search" aria-describedby="pa-answer" />
      {#if !q}<kbd class="pa-kbd" aria-hidden="true" title="Нажмите / чтобы начать поиск">/</kbd>{/if}
      {#if q}<button type="button" class="pa-clear" onclick={clear} aria-label="Очистить поиск"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round" /></svg></button>{/if}
    </div>
    <div class="pa-tags">
      <p class="pa-tags__t" id="pa-tags-t">Чаще всего ищут</p>
      <ul class="pa-tags__list" aria-labelledby="pa-tags-t">
        {#each tags as t, k}
          {@const on = norm(q.trim()) === norm(t.label) && dept === t.dept}
          <li style={`--k:${k}`}>
            <button type="button" class="pt" aria-pressed={on} onclick={() => pick(t, on)}>
              <span class="pt__top"><span class="pt__n">{t.label}</span><span class="pt__c c-num">{t.n}<span class="c-sr"> {plural(t.n, 'позиция', 'позиции', 'позиций')}</span></span></span>
              <span class="pt__p c-num"><span class="pt__from">от</span> {rub(t.min!)}</span>
              <span class="pt__bar" aria-hidden="true"><i style={`--a:${pos(t.min!)}%;--b:${pos(t.max!)}%`}></i></span>
              <span class="pt__to c-num">{t.max! > t.min! ? `до ${rub(t.max!)}` : 'одна цена'}</span>
            </button>
          </li>
        {/each}
      </ul>
    </div>
    <div class="pa-answer">
      <p class="pa-answer__b" id="pa-answer" role="status" aria-live="polite">
        {answer.text}{#if answer.range}<b>{answer.range}</b>{/if}{answer.after ?? ''}
      </p>
      {#if answer.widen}<button type="button" class="c-btn c-btn--soft pa-answer__btn" onclick={() => setDept('')}>Искать во всех отделениях</button>{/if}
      {#if answer.call}<a class="c-btn c-btn--soft pa-answer__btn" href={phoneHref}>Позвонить: {phone}</a>{/if}
    </div>
  </form>

  {#if priceMode}
  <div class="pa-back"><button type="button" class="c-btn c-btn--line pa-back__btn" onclick={back}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 6 8.5 12l6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /></svg>Все услуги</button></div>
  <div class="pa-body">
    <nav class="pa-depts" aria-label="Отделения">
      <p class="pa-depts__t" id="pa-depts-t">Отделения</p>
      <ul class="pa-depts__list" aria-labelledby="pa-depts-t">
        <li><button type="button" class="pa-dept" aria-pressed={dept === ''} onclick={() => setDept('')}><span>Все отделения</span><span class="pa-dept__n">{totalHits}</span></button></li>
        {#each depts as d (d.id)}
          {@const n = counts.get(d.id) ?? 0}
          {#if n || dept === d.id}
            <li><button type="button" class="pa-dept" aria-pressed={dept === d.id} onclick={() => setDept(dept === d.id ? '' : d.id)}><span>{d.name}</span><span class="pa-dept__n">{n}</span></button></li>
          {/if}
        {/each}
      </ul>
    </nav>

    <div class="pa-results">
      {#each view as g (g.d.id)}
        <section class="pa-group" aria-labelledby={`pa-g-${g.d.id}`}>
          <header class="pa-group__head">
            <h2 class="pa-group__t" id={`pa-g-${g.d.id}`}>{g.d.name}</h2>
            <span class="pa-group__n c-muted">{hits ? `${g.n} из ${g.d.items.length} ${plural(g.d.items.length, 'позиции', 'позиций', 'позиций')}` : `${g.n} ${plural(g.n, 'позиция', 'позиции', 'позиций')}`}</span>
            <span class="pa-group__links">
              {#if g.d.id === labsId}<a class="pa-link" href={labsHref}>Посчитать сумму анализов</a>{/if}
              <a class="pa-link" href={href(g.d.id)}>Об отделении<span class="c-sr">: {g.d.name}</span></a>
            </span>
          </header>
          {#snippet rowsOf(list: Block[])}
            {#each list as b}
              {#if sections[b.s].title}<h3 class="pa-sec" class:c-sr={b.cont}>{sections[b.s].title}{#if b.cont}, продолжение{/if}</h3>{/if}
              <ul class="pa-rows">
                {#each b.items as it (it.i)}
                  <li class="pa-row">
                    <span class="pa-name">{#each marks(it.n, re) as part}{#if part.m}<mark>{part.t}</mark>{:else}{part.t}{/if}{/each}{#if it.f & 2}<span class="pa-tag">акция</span>{/if}</span>
                    <span class="pa-price c-num" class:is-free={it.p === 0}>{#if it.f & 1 && it.p}<span class="pa-from">от </span>{/if}{priceText(it)}</span>
                  </li>
                {/each}
              </ul>
            {/each}
          {/snippet}
          {@render rowsOf(g.shown)}
          {#if g.rest.length}
            <details class="pa-more">
              <summary><span class="pa-more__open">Показать все {g.n}</span><span class="pa-more__close">Свернуть</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 10 5 5 5-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /></svg></summary>
              {@render rowsOf(g.rest)}
            </details>
          {/if}
        </section>
      {/each}

      <div class="pa-foot">
        <p><b>Не нашли услугу?</b> Позвоните, администратор подскажет цену и запишет: <a href={phoneHref}>{phone}</a></p>
        <p class="c-small c-muted">Цены справочные, точную стоимость уточняйте у администратора. Имеются противопоказания, необходима консультация специалиста.</p>
      </div>
    </div>
  </div>
  {/if}
</div>

<style>
  .pa { display: grid; gap: clamp(24px, 3vw, 40px); }

  /* ---- the assistant: question, field, answer ---- */
  .pa-ask {
    position: relative; isolation: isolate; overflow: hidden;
    display: grid; grid-template-columns: minmax(0, 1fr); row-gap: 14px; align-items: start;
    padding: clamp(20px, 3vw, 36px); border-radius: 36px; background: var(--c-surface); box-shadow: 0 40px 80px -60px rgba(0, 26, 139, 0.6);
  }
  /* A faint dot grid in the corner of the search card. */
  .pa-ask::before { content: ''; position: absolute; z-index: -1; inset: 0 0 auto auto; width: 46%; height: 100%; pointer-events: none;
    background: radial-gradient(circle at 1px 1px, rgba(0, 26, 139, 0.16) 1px, transparent 1.5px) 0 0 / 14px 14px;
    -webkit-mask: radial-gradient(120% 90% at 100% 0, #000, transparent 70%); mask: radial-gradient(120% 90% at 100% 0, #000, transparent 70%); }
  .pa-kbd { position: absolute; right: 18px; display: grid; place-items: center; min-width: 30px; height: 30px; padding: 0 8px; border-radius: 8px; background: var(--c-surface); box-shadow: inset 0 0 0 1px var(--c-line-strong), 0 2px 0 var(--c-line); color: var(--c-muted); font: 600 0.875rem/1 var(--c-font); pointer-events: none; }
  @media (hover: none), (max-width: 1023px) { .pa-kbd { display: none; } }
  .pa-field { position: relative; display: flex; align-items: center; border-radius: var(--c-r-field); background: var(--c-bg); box-shadow: inset 0 0 0 2px transparent; transition: box-shadow 0.2s ease; }
  .pa-field:focus-within { box-shadow: inset 0 0 0 2px var(--c-brand), 0 0 0 6px rgba(0, 26, 139, 0.1); }
  .pa-field__icon { position: absolute; left: 22px; width: 24px; height: 24px; color: var(--c-muted); pointer-events: none; }
  .pa-field input { flex: 1; min-width: 0; min-height: 68px; padding: 0 60px 0 58px; border: 0; background: transparent; font-size: clamp(1.0625rem, 0.95rem + 0.5vw, 1.375rem); font-weight: 500; -webkit-appearance: none; appearance: none; }
  .pa-field input::-webkit-search-cancel-button { display: none; }
  .pa-field input::placeholder { color: var(--c-muted); opacity: 1; }
  .pa-field input:focus-visible { outline: none; }
  .pa-clear { position: absolute; right: 12px; display: grid; place-items: center; width: 44px; height: 44px; border: 0; border-radius: 50%; background: var(--c-surface); cursor: pointer; }
  .pa-clear svg { width: 18px; height: 18px; }

  /* ---- popular prices: cards with a price range on one shared scale ---- */
  .pa-tags { display: grid; gap: 10px; }
  .pa-tags__t { margin: 0; font-size: 0.9375rem; font-weight: 600; color: var(--c-muted); }
  .pa-tags__list { list-style: none; display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 10px; }
  .pt { position: relative; display: grid; gap: 4px; width: 100%; height: 100%; padding: 14px 14px 12px; border: 1.5px solid transparent; border-radius: 18px; text-align: left; cursor: pointer; color: var(--c-ink);
    background: linear-gradient(var(--c-surface), var(--c-surface)) padding-box, linear-gradient(135deg, var(--c-line), var(--c-line)) border-box;
    transition: transform 0.2s var(--c-ease), box-shadow 0.2s ease; }
  .pt:hover { transform: translateY(-2px); box-shadow: 0 18px 32px -24px rgba(0, 26, 139, 0.55);
    background: linear-gradient(var(--c-surface), var(--c-surface)) padding-box, linear-gradient(135deg, #2f54eb, #e86c00) border-box; }
  .pt[aria-pressed='true'] { color: #fff; box-shadow: 0 18px 36px -22px rgba(0, 26, 139, 0.8);
    background: radial-gradient(circle at 1px 1px, rgba(255, 255, 255, 0.12) 1px, transparent 1.5px) 0 0 / 10px 10px padding-box, linear-gradient(160deg, #001a8b, #10163f) padding-box, linear-gradient(135deg, #5b7cff, #e86c00) border-box; }
  .pt__top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  .pt__n { font-weight: 600; font-size: 0.9375rem; line-height: 1.25; }
  .pt__c { flex: none; min-width: 26px; padding: 1px 7px; border-radius: 999px; background: var(--c-brand-soft); color: var(--c-brand); font-size: 0.75rem; font-weight: 700; text-align: center; line-height: 1.6; }
  .pt[aria-pressed='true'] .pt__c { background: rgba(255, 255, 255, 0.16); color: #fff; }
  .pt__p { margin-top: 4px; font-size: clamp(1.25rem, 1.1rem + 0.4vw, 1.5rem); font-weight: 700; letter-spacing: -0.02em; line-height: 1.15; white-space: nowrap; }
  .pt__from { font-size: 0.8125rem; font-weight: 500; letter-spacing: 0; color: var(--c-muted); }
  .pt[aria-pressed='true'] .pt__from { color: rgba(255, 255, 255, 0.75); }
  /* The bar is the price range: from the cheapest to the dearest line, on one scale for all cards. */
  .pt__bar { position: relative; height: 4px; margin-top: 6px; border-radius: 4px; background: var(--c-line); }
  .pt__bar i { position: absolute; top: 0; bottom: 0; left: var(--a); right: calc(100% - var(--b)); min-width: 4px; border-radius: inherit; background: linear-gradient(90deg, #2f54eb, #e86c00); }
  .pt[aria-pressed='true'] .pt__bar { background: rgba(255, 255, 255, 0.18); }
  .pt[aria-pressed='true'] .pt__bar i { box-shadow: 0 0 10px rgba(232, 108, 0, 0.7); }
  .pt__to { font-size: 0.8125rem; color: var(--c-muted); }
  .pt[aria-pressed='true'] .pt__to { color: rgba(255, 255, 255, 0.75); }
  @media (prefers-reduced-motion: no-preference) {
    .pt__bar i { animation: pt-grow 0.7s var(--c-ease) both; animation-delay: calc(var(--k, 0) * 60ms + 150ms); transform-origin: left; }
    @keyframes pt-grow { from { transform: scaleX(0); } }
  }
  @media (prefers-reduced-motion: reduce) { .pt { transition: none; } .pt:hover { transform: none; } }
  .pa-back { margin-bottom: calc(-1 * clamp(8px, 1.5vw, 20px)); }
  .pa-back__btn { min-height: 44px; padding-inline: 12px 18px; gap: 4px; }
  .pa-back__btn svg { width: 20px; height: 20px; }
  .pa-answer { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; min-height: 44px; }
  .pa-answer__b { margin: 0; padding: 14px 20px; border-radius: var(--c-r-bot); background: var(--c-brand-soft); font-size: 1.125rem; font-weight: 500; line-height: 1.4; }
  .pa-answer__b b { color: var(--c-brand); font-weight: 700; white-space: nowrap; font-variant-numeric: tabular-nums; }
  .pa-answer__b::before { content: ''; display: inline-block; width: 8px; height: 8px; margin-right: 10px; border-radius: 50%; background: #2a9257; box-shadow: 0 0 0 4px rgba(42, 146, 87, 0.18); vertical-align: 2px; }
  .pa-answer__btn { min-height: 44px; }

  /* ---- departments: sticky list on desktop, a swipe row on phones ---- */
  .pa-body { display: grid; grid-template-columns: 280px minmax(0, 1fr); gap: clamp(20px, 3vw, 48px); align-items: start; }
  .pa-depts { position: sticky; top: calc(var(--c-header-h) + 20px); max-height: calc(100vh - var(--c-header-h) - 40px); overflow: auto; overscroll-behavior: contain; padding: 14px 10px; border-radius: var(--c-r-card); background: var(--c-surface); scrollbar-width: thin; }
  .pa-depts__t { margin: 0 0 6px; padding: 0 12px; font-size: 0.875rem; font-weight: 600; color: var(--c-muted); }
  .pa-depts__list { list-style: none; display: grid; gap: 2px; }
  .pa-dept { display: flex; align-items: center; justify-content: space-between; gap: 12px; width: 100%; min-height: 44px; padding: 8px 12px; border: 0; border-radius: 14px; background: transparent; text-align: left; font-size: 0.9375rem; font-weight: 500; line-height: 1.25; cursor: pointer; transition: background-color 0.15s ease, color 0.15s ease; }
  .pa-dept:hover { background: var(--c-brand-soft); }
  .pa-dept[aria-pressed='true'] { background: var(--c-brand); color: #fff; }
  .pa-dept__n { flex: none; font-size: 0.8125rem; color: var(--c-muted); font-variant-numeric: tabular-nums; }
  .pa-dept[aria-pressed='true'] .pa-dept__n { color: #dfe3ff; }

  /* ---- price tables ---- */
  .pa-results { display: grid; gap: 20px; min-width: 0; }
  .pa-group { padding: clamp(18px, 2.4vw, 28px) clamp(18px, 2.6vw, 32px) clamp(10px, 1.4vw, 16px); border-radius: var(--c-r-card); background: var(--c-surface); }
  .pa-group__head { display: flex; flex-wrap: wrap; align-items: baseline; gap: 6px 14px; padding-bottom: 6px; }
  .pa-group__t { font-size: clamp(1.25rem, 1.1rem + 0.5vw, 1.5rem); letter-spacing: -0.02em; }
  .pa-group__n { font-size: 0.9375rem; }
  .pa-group__links { display: flex; flex-wrap: wrap; gap: 0 16px; margin-left: auto; }
  .pa-link { display: inline-flex; align-items: center; min-height: 44px; font-weight: 600; font-size: 0.9375rem; }
  .pa-sec { margin: 14px 0 2px; font-size: 0.875rem; font-weight: 600; letter-spacing: 0.01em; color: var(--c-muted); }
  .pa-rows { list-style: none; }
  .pa-row { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 4px 24px; align-items: baseline; margin-inline: -12px; padding: 12px; border-top: 1px solid var(--c-line); border-radius: 12px; transition: background-color 0.15s ease; }
  .pa-row:hover { background: #f4f5fd; }
  .pa-row:hover, .pa-row:hover + .pa-row { border-top-color: transparent; }
  .pa-sec + .pa-rows > .pa-row:first-child { border-top-color: transparent; }
  .pa-name { font-size: 1rem; line-height: 1.4; overflow-wrap: anywhere; }
  .pa-name mark { background: linear-gradient(transparent 58%, #ffd6ad 58%); color: inherit; }
  .pa-tag { display: inline-block; margin-left: 8px; padding: 1px 8px; border-radius: 999px; background: var(--c-user); color: var(--c-accent-ink); font-size: 0.75rem; font-weight: 600; vertical-align: 2px; line-height: 1.5; }
  .pa-price { font-weight: 700; white-space: nowrap; text-align: right; font-variant-numeric: tabular-nums; letter-spacing: -0.01em; }
  .pa-price.is-free { color: var(--c-ok-ink); }
  .pa-from { font-weight: 400; color: var(--c-muted); }
  .pa-more { border-top: 1px solid var(--c-line); }
  .pa-more > summary { display: inline-flex; align-items: center; gap: 6px; min-height: 44px; margin: 6px 0 4px; padding: 0 16px; border-radius: 999px; background: var(--c-brand-soft); color: var(--c-brand); font-weight: 600; font-size: 0.9375rem; cursor: pointer; list-style: none; transition: background-color 0.15s ease; }
  .pa-more > summary::-webkit-details-marker { display: none; }
  .pa-more > summary:hover { background: var(--c-brand-soft-2); }
  .pa-more > summary svg { width: 18px; height: 18px; transition: transform 0.2s var(--c-ease); }
  .pa-more[open] > summary svg { transform: rotate(180deg); }
  .pa-more__close, .pa-more[open] .pa-more__open { display: none; }
  .pa-more[open] .pa-more__close { display: inline; }
  @media (prefers-reduced-motion: reduce) { .pa-more > summary svg { transition: none; } }
  .pa-foot { display: grid; gap: 6px; padding: 8px 4px 0; }
  .pa-foot p { margin: 0; }

  @media (max-width: 1023px) {
    .pa-tags__list { grid-template-columns: repeat(3, minmax(0, 1fr)); }
    .pa-body { grid-template-columns: minmax(0, 1fr); }
    .pa-depts { position: static; max-height: none; overflow: visible; padding: 0; background: none; border-radius: 0; }
    .pa-depts__t { padding: 0; }
    /* One swipeable row; the page itself never scrolls sideways. */
    .pa-depts__list { display: flex; gap: 8px; overflow-x: auto; margin-inline: calc(-1 * var(--c-gutter)); padding: 4px var(--c-gutter) 8px; scroll-padding-inline: var(--c-gutter); scrollbar-width: none; }
    .pa-depts__list::-webkit-scrollbar { display: none; }
    .pa-depts__list li { flex: none; }
    .pa-dept { width: auto; white-space: nowrap; padding: 0 16px; border-radius: 999px; background: var(--c-surface); box-shadow: inset 0 0 0 1.5px var(--c-line); }
    .pa-dept[aria-pressed='true'] { box-shadow: none; }
  }
  @media (max-width: 640px) {
    .pa-tags__list { display: flex; overflow-x: auto; margin-inline: -16px; padding: 8px 16px 8px; scrollbar-width: none; }
    .pa-tags__list li { flex: none; width: 168px; }
    .pa-ask { padding: 16px; border-radius: 28px; row-gap: 12px; column-gap: 12px; align-items: center; }
    .pa-field input { min-height: 56px; padding: 0 52px 0 46px; }
    .pa-field__icon { left: 16px; width: 20px; height: 20px; }
    .pa-clear { right: 6px; }
    .pa-tags__list::-webkit-scrollbar { display: none; }
    .pa-answer__b { font-size: 1.0625rem; }
    .pa-group { border-radius: 20px; padding: 16px 16px 8px; }
    .pa-group__links { margin-left: 0; width: 100%; }
    /* Phones: the name gets the full width, the price sits under it on the right. */
    .pa-row { grid-template-columns: minmax(0, 1fr); gap: 2px; margin-inline: 0; padding: 10px 0; border-radius: 0; }
    .pa-price { text-align: right; }
    .pa-name { font-size: 0.9375rem; }
    .pa-price { font-size: 0.9375rem; }
  }
</style>
