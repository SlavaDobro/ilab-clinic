<script lang="ts">
  // «Услуги и цены»: the search asks what service you need and answers with a price range, then shows the matching
  // lines of the clinic's price lists grouped by department → section. ?q= and ?dept= in the address open a search or a
  // department (department cards on «Отделения» link here with ?dept=). Without JS the server-rendered default shows
  // the start of every department; the rest sits in <details>.
  import { onMount } from 'svelte';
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

  // ---- the price ruler: one log scale for the whole clinic, so departments compare at a glance ----
  // Every paid line is a dot on the scale; dots that land on the same spot are merged. Free lines and text-only prices
  // stay off it. The ruler is a picture (hidden from screen readers); the range is also said in words in the header.
  const paidAll = flat.filter((it) => it.p != null && it.p > 0).map((it) => it.p!);
  const LO = Math.log10(Math.min(...paidAll)), HI = Math.log10(Math.max(...paidAll));
  const at = (p: number) => +(((Math.log10(p) - LO) / (HI - LO)) * 100).toFixed(2);
  const ticks: { x: number; t: string }[] = [];
  for (let k = Math.ceil(LO); k <= Math.floor(HI); k++) ticks.push({ x: at(10 ** k), t: k >= 3 ? `${10 ** (k - 3)} тыс.` : `${10 ** k} ₽` });
  const ruler = new Map(depts.map((d) => {
    const paid = d.items.filter((it) => it.p != null && it.p > 0);
    const dots = new Map<number, number[]>();
    for (const it of paid) { const x = Math.round(at(it.p!) * 2) / 2; (dots.get(x) ?? dots.set(x, []).get(x)!).push(it.i); }
    const ps = paid.map((it) => it.p!);
    return [d.id, paid.length ? { min: Math.min(...ps), max: Math.max(...ps), dots: [...dots].map(([x, ids]) => ({ x, ids })) } : null] as const;
  }));
  const rangeText = (r: { min: number; max: number }) => (r.min === r.max ? rub(r.min) : `от ${rub(r.min).replace(/\s?₽$/, '')} до ${rub(r.max)}`);
  const href = (id: string) => deptHref.replace('__ID__', id);

  let q = $state('');
  let dept = $state('');
  let input: HTMLInputElement | undefined = $state();

  let tokens = $derived(tokenize(q));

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

  /** The result in words, also read out by screen readers. */
  type Answer = { text: string; range?: string; after?: string; widen?: boolean; call?: boolean };
  let answer = $derived.by((): Answer => {
    const dName = dept ? (depts.find((d) => d.id === dept)?.name ?? '') : '';
    if (!hits && !dept) return { text: `В прайсе ${flat.length} ${plural(flat.length, 'позиция', 'позиции', 'позиций')} в ${depts.length} отделениях. Напишите, что ищете, или выберите отделение.` };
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
    const p = new URLSearchParams(location.search);
    q = p.get('q') ?? '';
    const d = p.get('dept');
    if (d && depts.some((x) => x.id === d)) dept = d;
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
  function pick(t: (typeof tags)[number], on: boolean) {
    if (on) { q = ''; dept = ''; } else { q = t.label; dept = t.dept; }
    sync();
  }
  const priceText = (it: Item) => (it.p == null ? it.t : it.p === 0 ? 'Бесплатно' : rub(it.p));
</script>

<div class="pa">
  <form class="pa-ask" role="search" aria-label="Поиск по ценам" onsubmit={(e) => { e.preventDefault(); input?.blur(); }}>
    <label class="c-sr" for="pa-q">Найти услугу и цену</label>
    <div class="pa-field">
      <svg class="pa-field__icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" stroke-width="2" /><path d="m16 16 4.5 4.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" /></svg>
      <input id="pa-q" type="search" bind:this={input} value={q} oninput={(e) => setQuery((e.currentTarget as HTMLInputElement).value)}
        placeholder="Найти услугу" autocomplete="off" spellcheck="false" enterkeyhint="search" aria-describedby="pa-answer" />
      {#if q}<button type="button" class="pa-clear" onclick={clear} aria-label="Очистить поиск"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round" /></svg></button>{/if}
    </div>
    <div class="pa-tags">
      <p class="pa-tags__t" id="pa-tags-t">Чаще всего ищут</p>
      <ul class="pa-tags__list" aria-labelledby="pa-tags-t">
        {#each tags as t}
          {@const on = norm(q.trim()) === norm(t.label) && dept === t.dept}
          <li>
            <button type="button" class="pt" aria-pressed={on} onclick={() => pick(t, on)}>
              <span class="pt__top"><span class="pt__n">{t.label}</span></span>
              <span class="pt__p c-num"><span class="pt__from">от</span> {rub(t.min!)}</span>
              <span class="pt__to c-num">{t.max! > t.min! ? `до ${rub(t.max!)}` : 'одна цена'}</span>
              <span class="pt__bar" aria-hidden="true"><i style={`left:${at(t.min!)}%;width:max(6px, ${at(t.max!) - at(t.min!)}%)`}></i></span>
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
        {@const r = ruler.get(g.d.id)}
        <section class="pa-group" aria-labelledby={`pa-g-${g.d.id}`}>
          <header class="pa-group__head">
            <h2 class="pa-group__t" id={`pa-g-${g.d.id}`}>{g.d.name}</h2>
            <span class="pa-group__n c-muted">{hits ? `${g.n} из ${g.d.items.length} ${plural(g.d.items.length, 'позиции', 'позиций', 'позиций')}` : `${g.n} ${plural(g.n, 'позиция', 'позиции', 'позиций')}${r ? `, ${rangeText(r)}` : ''}`}</span>
            <span class="pa-group__links">
              {#if g.d.id === labsId}<a class="pa-link" href={labsHref}>Посчитать сумму анализов</a>{/if}
              <a class="pa-link" href={href(g.d.id)}>Об отделении<span class="c-sr">: {g.d.name}</span></a>
            </span>
          </header>
          {#if r}
            <div class="pa-ruler" class:is-search={!!hits} aria-hidden="true">
              <div class="pa-ruler__track">
                <span class="pa-ruler__seg" style={`left:${at(r.min)}%;width:${at(r.max) - at(r.min)}%`}></span>
                {#each ticks as tk}<span class="pa-ruler__tick" style={`left:${tk.x}%`}></span>{/each}
                {#each r.dots as dt (dt.x)}<i class:is-hit={!!hits && dt.ids.some((id) => hits!.has(id))} style={`left:${dt.x}%`}></i>{/each}
              </div>
              <div class="pa-ruler__axis">{#each ticks as tk}<span style={`left:${tk.x}%`}>{tk.t}</span>{/each}</div>
            </div>
          {/if}
          {#snippet rowsOf(list: Block[])}
            {#each list as b}
              {#if sections[b.s].title}<h3 class="pa-sec" class:c-sr={b.cont}>{sections[b.s].title}{#if b.cont}, продолжение{/if}</h3>{/if}
              <ul class="pa-rows">
                {#each b.items as it (it.i)}
                  <li class="pa-row">
                    <span class="pa-name">{#each marks(it.n, re) as part}{#if part.m}<mark>{part.t}</mark>{:else}{part.t}{/if}{/each}{#if it.f & 2}<span class="pa-tag">акция</span>{/if}</span>
                    <span class="pa-dots" aria-hidden="true"></span>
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
</div>

<style>
  .pa { display: grid; gap: clamp(24px, 3vw, 40px); }

  /* ---- search ---- */
  .pa-ask {
    display: grid; grid-template-columns: minmax(0, 1fr); row-gap: 14px; align-items: start;
    padding: clamp(20px, 3vw, 36px); border-radius: var(--c-r-card); background: var(--c-surface);
  }
  .pa-field { position: relative; display: flex; align-items: center; border-radius: var(--c-r-field); background: var(--c-surface); box-shadow: inset 0 0 0 1.5px var(--c-line-strong); transition: box-shadow 0.15s ease-out; }
  .pa-field:focus-within { box-shadow: inset 0 0 0 2px var(--c-brand); }
  .pa-field__icon { position: absolute; left: 20px; width: 22px; height: 22px; color: var(--c-muted); pointer-events: none; }
  .pa-field input { flex: 1; min-width: 0; min-height: 60px; padding: 0 60px 0 56px; border: 0; background: transparent; font-size: 1.0625rem; -webkit-appearance: none; appearance: none; }
  .pa-field input::-webkit-search-cancel-button { display: none; }
  .pa-field input::placeholder { color: var(--c-muted); opacity: 1; }
  .pa-field input:focus-visible { outline: none; }
  .pa-clear { position: absolute; right: 12px; display: grid; place-items: center; width: 44px; height: 44px; border: 0; border-radius: 50%; background: var(--c-surface); cursor: pointer; }
  .pa-clear svg { width: 18px; height: 18px; }

  /* ---- popular prices ---- */
  .pa-tags { display: grid; gap: 10px; }
  .pa-tags__t { margin: 0; font-size: 0.9375rem; color: var(--c-muted); }
  .pa-tags__list { list-style: none; display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 10px; }
  .pt { display: grid; align-content: space-between; gap: 2px; width: 100%; height: 100%; padding: 14px 16px; border: 0; border-radius: var(--c-r-s); background: var(--c-bg); text-align: left; cursor: pointer; color: var(--c-ink); transition: background-color 0.15s ease-out, color 0.15s ease-out; }
  .pt__n { font-weight: 600; font-size: 0.9375rem; line-height: 1.25; }
  .pt__p { margin-top: 8px; font-size: 1.25rem; font-weight: 600; letter-spacing: -0.02em; line-height: 1.2; white-space: nowrap; }
  .pt__from, .pt__to { font-size: 0.8125rem; font-weight: 400; letter-spacing: 0; color: var(--c-muted); }
  .pt__bar { position: relative; display: block; height: 4px; margin-top: 10px; border-radius: 2px; background: color-mix(in oklab, var(--c-line-strong) 55%, transparent); }
  .pt__bar i { position: absolute; top: 0; bottom: 0; border-radius: 2px; background: var(--c-accent); }
  .pt[aria-pressed='true'] .pt__bar { background: rgba(255, 255, 255, 0.28); }
  .pt[aria-pressed='true'] .pt__bar i { background: #fff; }
  .pt[aria-pressed='true'] { background: var(--c-brand); color: #fff; }
  .pt[aria-pressed='true'] :is(.pt__from, .pt__to) { color: #dfe6ff; }
  @media (hover: hover) { .pt[aria-pressed='false']:hover { background: var(--c-brand-soft); } }
  .pa-answer { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; min-height: 44px; }
  .pa-answer__b { margin: 0; font-weight: 500; }
  .pa-answer__b b { font-weight: 600; white-space: nowrap; font-variant-numeric: tabular-nums; }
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
  /* The ruler: the clinic's whole price range on a log scale, this department's span and every line as a dot. */
  .pa-ruler { margin: 2px 0 14px; }
  .pa-ruler__track { position: relative; height: 18px; margin-inline: 6px; }
  .pa-ruler__track::before { content: ''; position: absolute; left: 0; right: 0; top: 8px; height: 2px; border-radius: 1px; background: var(--c-line); }
  .pa-ruler__seg { position: absolute; top: 6px; height: 6px; min-width: 6px; margin-left: -3px; padding-right: 6px; border-radius: 3px; background: var(--c-brand-soft-2); box-sizing: content-box; }
  .pa-ruler__tick { position: absolute; top: 4px; width: 1px; height: 10px; background: var(--c-line-strong); }
  .pa-ruler__track i { position: absolute; top: 5px; width: 8px; height: 8px; margin-left: -4px; border-radius: 50%; background: var(--c-brand); opacity: 0.55; transition: opacity 0.15s ease-out, background-color 0.15s ease-out; }
  .pa-ruler.is-search .pa-ruler__track i { opacity: 0.16; }
  .pa-ruler.is-search .pa-ruler__track i.is-hit { opacity: 1; background: var(--c-accent); }
  .pa-ruler__axis { position: relative; height: 16px; margin-inline: 6px; }
  .pa-ruler__axis span { position: absolute; top: 2px; transform: translateX(-50%); font-size: 0.75rem; line-height: 1; color: var(--c-muted); white-space: nowrap; font-variant-numeric: tabular-nums; }
  .pa-sec { margin: 14px 0 2px; font-size: 0.875rem; font-weight: 600; letter-spacing: 0.01em; color: var(--c-muted); }
  .pa-rows { list-style: none; }
  .pa-row { display: grid; grid-template-columns: minmax(0, max-content) minmax(32px, 1fr) auto; gap: 4px 10px; align-items: end; margin-inline: -12px; padding: 10px 12px; border-radius: 12px; transition: background-color 0.15s ease; }
  @media (hover: hover) and (pointer: fine) { .pa-row:hover { background: #f4f5fd; } }
  /* Dot leaders from the name to the price, as in a printed price list. */
  .pa-dots { align-self: end; height: 4px; margin-bottom: 0.42em; background: radial-gradient(circle, var(--c-line-strong) 1.1px, transparent 1.5px) left center / 7px 4px repeat-x; }
  .pa-name { font-size: 1rem; line-height: 1.4; overflow-wrap: anywhere; }
  .pa-name mark { background: linear-gradient(transparent 58%, #ffd6ad 58%); color: inherit; }
  .pa-tag { display: inline-block; margin-left: 8px; padding: 1px 8px; border-radius: var(--c-r-chip); background: var(--c-user); color: var(--c-accent-ink); font-size: 0.75rem; font-weight: 600; vertical-align: 2px; line-height: 1.5; }
  .pa-price { font-weight: 700; white-space: nowrap; text-align: right; font-variant-numeric: tabular-nums; letter-spacing: -0.01em; }
  .pa-price.is-free { color: var(--c-ok-ink); }
  .pa-from { font-weight: 400; color: var(--c-muted); }
  .pa-more { border-top: 1px solid var(--c-line); }
  .pa-more > summary { display: inline-flex; align-items: center; gap: 6px; min-height: 44px; margin: 6px 0 4px; padding: 0 16px; border-radius: var(--c-r-chip); background: var(--c-brand-soft); color: var(--c-brand); font-weight: 600; font-size: 0.9375rem; cursor: pointer; list-style: none; transition: background-color 0.15s ease; }
  .pa-more > summary::-webkit-details-marker { display: none; }
  .pa-more > summary:hover { background: var(--c-brand-soft-2); }
  .pa-more > summary svg { width: 18px; height: 18px; transition: transform 0.2s var(--c-ease); }
  .pa-more[open] > summary svg { transform: rotate(180deg); }
  .pa-more__close, .pa-more[open] .pa-more__open { display: none; }
  .pa-more[open] .pa-more__close { display: inline; }
  @media (prefers-reduced-motion: reduce) { .pa-more > summary svg, .pa-ruler__track i { transition: none; } }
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
    .pa-dept { width: auto; white-space: nowrap; padding: 0 16px; border-radius: var(--c-r-chip); background: var(--c-surface); box-shadow: inset 0 0 0 1.5px var(--c-line); }
    .pa-dept[aria-pressed='true'] { box-shadow: none; }
  }
  @media (max-width: 640px) {
    .pa-tags__list { display: flex; overflow-x: auto; margin-inline: -16px; padding: 8px 16px 8px; scrollbar-width: none; }
    .pa-tags__list li { flex: none; width: 168px; }
    .pa-ask { padding: 16px; border-radius: var(--c-r-card); row-gap: 12px; column-gap: 12px; align-items: center; }
    .pa-field input { min-height: 56px; padding: 0 52px 0 46px; }
    .pa-field__icon { left: 16px; width: 20px; height: 20px; }
    .pa-clear { right: 6px; }
    .pa-tags__list::-webkit-scrollbar { display: none; }
    .pa-answer__b { margin: 0; font-weight: 500; }
    .pa-group { border-radius: 20px; padding: 16px 16px 8px; }
    .pa-group__links { margin-left: 0; width: 100%; }
    /* Phones: the name gets the full width, the price sits under it on the right. */
    .pa-row { grid-template-columns: minmax(0, 1fr) auto; gap: 2px 10px; margin-inline: 0; padding: 9px 0; border-radius: 0; }
    .pa-name { grid-column: 1 / -1; }
    .pa-price { text-align: right; }
    .pa-name { font-size: 0.9375rem; }
    .pa-price { font-size: 0.9375rem; }
  }
</style>
