<script lang="ts">
  // «Услуги и цены»: one search over all price lists, and below it the departments as an accordion. Each row says how
  // many services there are and the lowest price; opening it shows the whole list at once, with links to its sections.
  // A search replaces the accordion with only the matching lines, grouped by department. ?q= opens a search, ?dept=
  // opens that department (department pages and the home page link here with ?dept=). Without JS the accordion is
  // native <details>, so every price is still reachable.
  import { onMount } from 'svelte';
  import { tokenize, prepare, score, markRe, marks, rub, plural, norm } from './prices-search';

  let {
    raw, deptHref, labsHref, labsId, phone, phoneHref, icons = {}, hrefs = {},
  }: { icons?: Record<string, string>; /** Departments whose page is not at deptHref (WordPress). */ hrefs?: Record<string, string>; raw: string; deptHref: string; labsHref: string; labsId: string; phone: string; phoneHref: string } = $props();

  type Item = { i: number; n: string; p: number | null; f: number; t: string; s: number };
  type Section = { title: string };
  type Dept = { id: string; name: string; items: Item[]; order: number };

  // ---- unpack the compact catalogue ----
  const sections: Section[] = [];
  const depts: Dept[] = [];
  const flat: Item[] = [];
  const rows: ReturnType<typeof prepare>[] = [];
  {
    // Written through depts[…], not through a variable: this part also runs in PHP (WordPress), where a list in a variable is a copy.
    for (const line of raw.split('\n')) {
      if (line.startsWith('#')) {
        const [id, name] = line.slice(1).split('\t');
        depts.push({ id, name, items: [], order: depts.length });
      } else if (line.startsWith('§')) {
        sections.push({ title: line.slice(1) });
      } else if (depts.length) {
        const [n, p, f, t = ''] = line.split('\t');
        const it: Item = { i: flat.length, n, p: p === '' ? null : +p, f: +f, t, s: sections.length - 1 };
        depts[depts.length - 1].items.push(it);
        flat.push(it);
        // Section titles help ("УЗИ", "Рентгенология"); department names are too broad, except "анализ" for the lab list.
        rows.push(prepare(n, sections[it.s].title + (depts[depts.length - 1].id === labsId ? ' анализ' : '')));
      }
    }
  }
  const deptOf = new Map(depts.flatMap((d) => d.items.map((it) => [it.i, d] as const)));

  // ---- what each accordion row says, and the sections to jump to inside it ----
  const meta = new Map(depts.map((d) => {
    const paid = d.items.filter((it) => it.p != null && it.p > 0).map((it) => it.p!);
    const secs: { s: number; title: string }[] = [];
    for (const it of d.items) if (sections[it.s].title && secs.at(-1)?.s !== it.s) secs.push({ s: it.s, title: sections[it.s].title });
    return [d.id, { n: d.items.length, min: paid.length ? Math.min(...paid) : null, secs }] as const;
  }));
  const href = (id: string) => hrefs[id] ?? deptHref.replace('__ID__', id);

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
      if (out.length && out[out.length - 1].s === it.s) out[out.length - 1].items.push(it);
      else out.push({ s: it.s, cont: !out.length && it.s === prevSection, items: [it] });
    }
    return out;
  }

  let view = $derived.by(() => {
    const out: { d: Dept; n: number; list: Block[]; best: number }[] = [];
    if (!hits) return out;
    for (const d of depts) {
      if (dept && d.id !== dept) continue;
      const items = d.items.filter((it) => hits!.has(it.i));
      if (!items.length) continue;
      out.push({ d, n: items.length, list: blocks(items), best: Math.max(...items.map((it) => hits!.get(it.i)!)) });
    }
    return out.sort((a, b) => b.best - a.best || a.d.order - b.d.order);
  });
  const allBlocks = new Map(depts.map((d) => [d.id, blocks(d.items)]));

  // Open accordion rows. ?dept= opens one on load; the reader then opens and closes them freely.
  let opened = $state<string[]>([]);
  function toggleOpen(id: string, on: boolean) {
    if (on === opened.includes(id)) return;
    opened = on ? [...opened, id] : opened.filter((x) => x !== id);
  }

  /** The result in words, also read out by screen readers. */
  type Answer = { text: string; range?: string; after?: string; widen?: boolean; call?: boolean };
  let answer = $derived.by((): Answer => {
    const dName = dept ? (depts.find((d) => d.id === dept)?.name ?? '') : '';
    if (!hits) return { text: 'Найдите услугу или откройте отделение.' };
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
    if (!d || !depts.some((x) => x.id === d)) return;
    if (q.trim()) { dept = d; return; }
    // Without a search, ?dept= opens that department and brings it into view.
    opened = [d];
    requestAnimationFrame(() => document.getElementById(`pa-d-${d}`)?.scrollIntoView({ block: 'start' }));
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
    { label: 'Металлические брекеты', dept: 'ortodonticheskaya-klinika' },
    { label: 'Имплантация одного зуба', dept: 'stomatologiya' },
    { label: 'Коронарография', dept: 'tsentr-kardiologii' },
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
        placeholder="Например, МРТ" autocomplete="off" spellcheck="false" enterkeyhint="search" aria-describedby="pa-answer" />
      {#if q}<button type="button" class="pa-clear" onclick={clear} aria-label="Очистить поиск"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round" /></svg></button>{/if}
    </div>
    <div class="pa-tags">
      <span class="pa-tags__t" id="pa-tags-t">Часто ищут:</span>
      <ul class="pa-tags__list" aria-labelledby="pa-tags-t">
        {#each tags as t}
          {@const on = norm(q.trim()) === norm(t.label) && dept === t.dept}
          <li><button type="button" class="pt" aria-pressed={on} onclick={() => pick(t, on)}>{t.label}<span class="pt__p c-num">от {rub(t.min!)}</span></button></li>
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

  {#snippet rowsOf(list: Block[], anchors: boolean)}
    {#each list as b}
      {#if sections[b.s].title}<h3 class="pa-sec" id={anchors ? `pa-s-${b.s}` : undefined}>{sections[b.s].title}</h3>{/if}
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

  {#if hits}
    <div class="pa-results">
      {#each view as g (g.d.id)}
        <section class="pa-group" aria-labelledby={`pa-g-${g.d.id}`}>
          <header class="pa-group__head">
            <h2 class="pa-group__t" id={`pa-g-${g.d.id}`}>{g.d.name}</h2>
            <span class="pa-group__n">{g.n} из {g.d.items.length}</span>
            <a class="pa-link" href={href(g.d.id)}>Об отделении<span class="c-sr">: {g.d.name}</span></a>
          </header>
          {@render rowsOf(g.list, false)}
        </section>
      {/each}
    </div>
  {:else}
    <ul class="pa-acc" aria-label="Прайс по отделениям">
      {#each depts as d (d.id)}
        {@const m = meta.get(d.id)!}
        <li>
          {#if !d.items.length}
            <div class="pa-dep pa-dep--none" id={`pa-d-${d.id}`}>
              {#if icons[d.id]}<img class="pa-dep__ico" src={icons[d.id]} width="48" height="48" alt="" loading="lazy" decoding="async" />{/if}
              <h2 class="pa-dep__name"><a href={href(d.id)}>{d.name}</a></h2>
              <p class="pa-dep__meta">Цены подскажет администратор: <a class="c-num" href={phoneHref}>{phone}</a></p>
            </div>
          {:else}
          <details class="pa-dep" id={`pa-d-${d.id}`} open={opened.includes(d.id)} ontoggle={(e) => toggleOpen(d.id, (e.currentTarget as HTMLDetailsElement).open)}>
            <summary class="pa-dep__sum">
              {#if icons[d.id]}<img class="pa-dep__ico" src={icons[d.id]} width="48" height="48" alt="" loading="lazy" decoding="async" />{/if}
              <h2 class="pa-dep__name">{d.name}</h2>
              <span class="pa-dep__meta"><span class="c-num">{m.n} {plural(m.n, 'услуга', 'услуги', 'услуг')}</span>{#if m.min}<span class="pa-dep__min c-num">от {rub(m.min)}</span>{/if}</span>
              <svg class="pa-dep__chev" viewBox="0 0 24 24" aria-hidden="true"><path d="m7 10 5 5 5-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /></svg>
            </summary>
            <div class="pa-dep__body">
              {#if m.secs.length > 2}
                <nav class="pa-jump" aria-label={`Разделы прайса: ${d.name}`}>
                  <ul>{#each m.secs as sx (sx.s)}<li><a href={`#pa-s-${sx.s}`}>{sx.title}</a></li>{/each}</ul>
                </nav>
              {/if}
              {@render rowsOf(allBlocks.get(d.id)!, true)}
              <p class="pa-dep__links">
                {#if d.id === labsId}<a class="pa-link" href={labsHref}>Посчитать сумму анализов</a>{/if}
                <a class="pa-link" href={href(d.id)}>Об отделении<span class="c-sr">: {d.name}</span></a>
              </p>
            </div>
          </details>
          {/if}
        </li>
      {/each}
    </ul>
  {/if}

  <aside class="pa-foot" aria-label="Запись и уточнение цены">
    <p><b>Не нашли услугу?</b> Позвоните, администратор подскажет цену и запишет.</p>
    <a class="c-btn c-btn--primary pa-foot__call" href={phoneHref}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.6 3.5h2.6l1.4 4.2-2 1.4a11.5 11.5 0 0 0 6.3 6.3l1.4-2 4.2 1.4v2.6a2 2 0 0 1-2.2 2A16.6 16.6 0 0 1 4.6 5.7a2 2 0 0 1 2-2.2Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" /></svg><span class="pa-nowrap">{phone}</span></a>
    <p class="c-small c-muted">Цены справочные, точную стоимость уточняйте у администратора. Имеются противопоказания, необходима консультация специалиста.</p>
  </aside>
</div>

<style>
  .pa { display: grid; gap: clamp(20px, 2.6vw, 32px); }
  /* Wide screens: the price list on the left, a sticky «call us» card on the right. */
  @media (min-width: 1100px) {
    .pa { grid-template-columns: minmax(0, 1fr) 300px; align-items: start; column-gap: clamp(24px, 3vw, 40px); }
    .pa > :not(.pa-foot) { grid-column: 1; }
    .pa-foot { grid-column: 2; grid-row: 1 / span 2; position: sticky; top: calc(var(--c-header-h) + 20px); padding: 24px !important; border-radius: var(--c-r-card); background: var(--c-surface); }
  }

  /* ---- search ---- */
  .pa-ask { display: grid; grid-template-columns: minmax(0, 1fr); row-gap: 14px; padding: clamp(18px, 2.6vw, 28px); border-radius: var(--c-r-card); background: var(--c-surface); }
  .pa-field { position: relative; display: flex; align-items: center; border-radius: var(--c-r-field); background: var(--c-surface); box-shadow: inset 0 0 0 1.5px var(--c-line-strong); transition: box-shadow 0.15s ease-out; }
  .pa-field:focus-within { box-shadow: inset 0 0 0 2px var(--c-brand); }
  .pa-field__icon { position: absolute; left: 20px; width: 22px; height: 22px; color: var(--c-muted); pointer-events: none; }
  .pa-field input { flex: 1; min-width: 0; min-height: 60px; padding: 0 60px 0 56px; border: 0; background: transparent; font-size: 1.0625rem; -webkit-appearance: none; appearance: none; }
  .pa-field input::-webkit-search-cancel-button { display: none; }
  .pa-field input::placeholder { color: var(--c-muted); opacity: 1; }
  .pa-field input:focus-visible { outline: none; }
  .pa-clear { position: absolute; right: 8px; display: grid; place-items: center; width: 44px; height: 44px; border: 0; border-radius: 50%; background: var(--c-surface); cursor: pointer; }
  .pa-clear svg { width: 18px; height: 18px; }

  .pa-tags { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 10px; }
  .pa-tags__t { font-size: 0.9375rem; color: var(--c-muted); }
  .pa-tags__list { list-style: none; display: flex; flex-wrap: wrap; gap: 8px; }
  .pt { display: inline-flex; align-items: baseline; gap: 8px; min-height: 40px; padding: 9px 14px; border: 0; border-radius: var(--c-r-chip); background: var(--c-bg); color: var(--c-ink); font-size: 0.9375rem; font-weight: 500; white-space: nowrap; cursor: pointer; transition: background-color 0.15s ease-out; }
  .pt__p { font-size: 0.875rem; color: var(--c-muted); font-variant-numeric: tabular-nums; }
  .pt[aria-pressed='true'] { background: var(--c-brand); color: #fff; }
  .pt[aria-pressed='true'] .pt__p { color: #dfe6ff; }
  @media (hover: hover) and (pointer: fine) { .pt[aria-pressed='false']:hover { background: var(--c-brand-soft); } }
  .pa-answer { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; min-height: 28px; }
  .pa-answer__b { margin: 0; font-weight: 500; }
  .pa-answer__b b { font-weight: 600; white-space: nowrap; font-variant-numeric: tabular-nums; }
  .pa-answer__btn { min-height: 44px; }

  /* ---- price lines (shared by the accordion and the search) ---- */
  /* Room for the sticky header and the department's sticky name above a section that was jumped to. */
  .pa-sec { margin: 18px 0 4px; font-size: 0.9375rem; font-weight: 600; color: var(--c-muted); scroll-margin-top: calc(var(--c-header-h) + 96px); }
  .pa-rows { list-style: none; }
  .pa-row { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 16px; align-items: baseline; padding: 11px 0; border-top: 1px solid var(--c-line); }
  .pa-name { font-size: 1rem; line-height: 1.4; overflow-wrap: anywhere; }
  .pa-name mark { background: linear-gradient(transparent 58%, #ffd6ad 58%); color: inherit; }
  .pa-tag { display: inline-block; margin-left: 8px; padding: 1px 8px; border-radius: var(--c-r-chip); background: var(--c-user); color: var(--c-accent-ink); font-size: 0.75rem; font-weight: 600; vertical-align: 2px; line-height: 1.5; }
  .pa-price { font-weight: 700; white-space: nowrap; text-align: right; font-variant-numeric: tabular-nums; }
  .pa-price.is-free { color: var(--c-ok-ink); }
  .pa-from { font-weight: 400; color: var(--c-muted); }
  .pa-link { display: inline-flex; align-items: center; min-height: 44px; font-weight: 600; font-size: 0.9375rem; }

  /* ---- the accordion ---- */
  .pa-acc { list-style: none; display: grid; gap: 8px; }
  .pa-dep { border-radius: var(--c-r-card); background: var(--c-surface); }
  /* The same pictures as on the home page, so a department is recognised in both places. */
  .pa-dep__ico { flex: none; width: 48px; height: 48px; object-fit: contain; }
  .pa-dep--none { display: grid; grid-template-columns: 48px minmax(0, 1fr) auto; align-items: center; gap: 4px 16px; min-height: 72px; padding: 12px clamp(16px, 2.4vw, 28px) 12px 16px; }
  .pa-dep--none .pa-dep__meta { margin: 0; white-space: normal; }
  .pa-dep--none .pa-dep__name a { color: var(--c-ink); }
  .pa-dep__sum { display: grid; grid-template-columns: 48px minmax(0, 1fr) auto auto; align-items: center; gap: 4px 16px; min-height: 72px; padding: 12px clamp(16px, 2.4vw, 28px) 12px 16px; border-radius: var(--c-r-card); cursor: pointer; list-style: none; scroll-margin-top: calc(var(--c-header-h) + 16px); }
  .pa-dep__sum::-webkit-details-marker { display: none; }
  .pa-dep__sum:focus-visible { outline: 3px solid var(--c-focus); outline-offset: 2px; }
  @media (hover: hover) and (pointer: fine) { .pa-dep__sum:hover .pa-dep__chev { background: var(--c-brand-soft); color: var(--c-brand); } }
  .pa-dep__name { font-size: clamp(1.0625rem, 1rem + 0.3vw, 1.25rem); font-weight: 600; letter-spacing: -0.01em; line-height: 1.25; }
  .pa-dep__meta { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 2px 16px; font-size: 0.9375rem; color: var(--c-muted); white-space: nowrap; }
  .pa-dep__min { color: var(--c-ink); font-weight: 600; }
  .pa-dep__chev { width: 36px; height: 36px; padding: 6px; border-radius: 50%; background: var(--c-bg); color: var(--c-ink); transition: transform 0.2s var(--c-ease), background-color 0.15s ease-out; }
  .pa-dep[open] .pa-dep__chev { transform: rotate(180deg); }
  .pa-dep__body { padding: 0 clamp(16px, 2.4vw, 28px) 8px; }
  /* An open department keeps its name at the top while its list scrolls, so it can be closed from anywhere. */
  .pa-dep[open] .pa-dep__sum { position: sticky; top: var(--c-header-h); z-index: 2; background: var(--c-surface); border-bottom-left-radius: 0; border-bottom-right-radius: 0; box-shadow: 0 1px 0 var(--c-line); }
  .pa-jump ul { list-style: none; display: flex; flex-wrap: wrap; gap: 6px; padding-bottom: 6px; }
  .pa-jump a { display: inline-flex; align-items: center; min-height: 36px; padding: 0 12px; border-radius: var(--c-r-chip); background: var(--c-bg); color: var(--c-ink); font-size: 0.875rem; text-decoration: none; }
  @media (hover: hover) and (pointer: fine) { .pa-jump a:hover { background: var(--c-brand-soft); color: var(--c-brand); } }
  .pa-dep__links { display: flex; flex-wrap: wrap; gap: 0 20px; margin: 4px 0 0; border-top: 1px solid var(--c-line); }

  /* ---- search results ---- */
  .pa-results { display: grid; gap: 8px; }
  .pa-group { padding: 6px clamp(16px, 2.4vw, 28px) 10px; border-radius: var(--c-r-card); background: var(--c-surface); }
  .pa-group__head { display: flex; flex-wrap: wrap; align-items: center; gap: 0 14px; min-height: 56px; }
  .pa-group__t { font-size: clamp(1.0625rem, 1rem + 0.3vw, 1.25rem); font-weight: 600; letter-spacing: -0.01em; }
  .pa-group__n { font-size: 0.9375rem; color: var(--c-muted); font-variant-numeric: tabular-nums; }
  .pa-group__head .pa-link { margin-left: auto; }

  .pa-foot { display: grid; gap: 12px; padding: 4px 4px 0; }
  .pa-foot p { margin: 0; }
  .pa-nowrap { white-space: nowrap; }
  .pa-foot__call { justify-self: start; gap: 10px; max-width: 100%; }
  .pa-foot__call svg { flex: none; width: 20px; height: 20px; }
  @media (min-width: 1100px) { .pa-foot__call { justify-self: stretch; } }

  @media (max-width: 640px) {
    .pa-ask { padding: 16px; row-gap: 12px; }
    .pa-field input { min-height: 56px; padding: 0 52px 0 46px; font-size: 1rem; }
    .pa-field__icon { left: 16px; width: 20px; height: 20px; }
    .pa-clear { right: 6px; }
    /* Phones: the tags become one swipeable row. */
    .pa-tags { display: grid; gap: 8px; }
    .pa-tags__list { flex-wrap: nowrap; overflow-x: auto; margin-inline: -16px; padding: 0 16px 4px; scrollbar-width: none; }
    .pa-tags__list::-webkit-scrollbar { display: none; }
    .pa-tags__list li { flex: none; }
    .pa-dep__sum { grid-template-columns: 44px minmax(0, 1fr) auto; gap: 2px 12px; min-height: 64px; padding: 10px 12px; }
    .pa-dep--none { grid-template-columns: 44px minmax(0, 1fr); gap: 2px 12px; padding: 10px 12px; }
    .pa-dep__ico { grid-row: 1 / span 2; width: 44px; height: 44px; }
    .pa-dep__meta { grid-row: 2; grid-column: 2; justify-content: flex-start; font-size: 0.875rem; }
    .pa-dep__chev { grid-row: 1 / span 2; grid-column: 3; }
    .pa-dep__body, .pa-group { padding-inline: 16px; }
    .pa-row { gap: 12px; padding: 10px 0; }
    .pa-name, .pa-price { font-size: 0.9375rem; }
    .pa-group__head .pa-link { margin-left: 0; }
  }
  @media (prefers-reduced-motion: reduce) { .pa-dep__chev { transition: none; } }
</style>
