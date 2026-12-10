<script lang="ts">
  // Reviews as a dashboard: score, distribution, monthly chart (own SVG), sources. Everything follows the filters.
  // Filter logic follows components/ReviewsHub.svelte, including ?doctor=<id> and ?group=<id>.
  // Data in the previews is DEMO; the real site feeds genuine reviews with links to their source.
  export interface DashReview {
    id: string; name: string; date: string; dateText: string; rating: number; text: string; source: string; visited: boolean;
    doctor: { id: string; name: string; role: string; href: string; photo: string | null; initials: string; groups: string[] } | null;
  }
  let { reviews, groups, pageSize = 10 }: { reviews: DashReview[]; groups: { id: string; title: string }[]; pageSize?: number } = $props();

  const uid = Math.random().toString(36).slice(2, 8);
  let group = $state('');
  let doctor = $state('');
  let stars = $state<'all' | '5' | '4' | 'low'>('all');
  let source = $state('');
  let q = $state('');
  let sort = $state<'new' | 'old' | 'low'>('new');
  let shown = $state(pageSize);

  $effect(() => {
    const p = new URLSearchParams(location.search);
    doctor = p.get('doctor') ?? '';
    group = p.get('group') ?? '';
  });

  const norm = (s: string) => s.toLowerCase().replace(/ё/g, 'е');
  const doctorsInGroup = $derived.by(() => {
    const m = new Map<string, string>();
    for (const r of reviews) if (r.doctor && (!group || r.doctor.groups.includes(group))) m.set(r.doctor.id, r.doctor.name);
    return [...m].sort((a, b) => a[1].localeCompare(b[1], 'ru'));
  });
  const SOURCES = [...new Set(reviews.map((r) => r.source))];

  // Each tile ignores its own dimension (crossfilter), so a click on a bar never empties that tile.
  function apply(skip: '' | 'stars' | 'source' = '') {
    const words = norm(q).split(/\s+/).filter(Boolean);
    return reviews.filter((r) => {
      if (group && !r.doctor?.groups.includes(group)) return false;
      if (doctor && r.doctor?.id !== doctor) return false;
      if (skip !== 'stars') {
        if (stars === '5' && r.rating !== 5) return false;
        if (stars === '4' && r.rating !== 4) return false;
        if (stars === 'low' && r.rating > 3) return false;
      }
      if (skip !== 'source' && source && r.source !== source) return false;
      if (words.length) {
        const hay = norm(r.text + ' ' + (r.doctor ? r.doctor.name + ' ' + r.doctor.role : ''));
        if (!words.every((w) => hay.includes(w.length > 4 ? w.slice(0, -1) : w))) return false;
      }
      return true;
    });
  }
  let filtered = $derived.by(() => {
    const list = apply();
    if (sort === 'old') return list.toSorted((a, b) => a.date.localeCompare(b.date));
    if (sort === 'low') return list.toSorted((a, b) => a.rating - b.rating || b.date.localeCompare(a.date));
    return list.toSorted((a, b) => b.date.localeCompare(a.date));
  });
  let noStars = $derived(apply('stars'));
  let noSource = $derived(apply('source'));
  let visible = $derived(filtered.slice(0, shown));
  let active = $derived(!!(group || doctor || stars !== 'all' || source || q));
  const again = () => (shown = pageSize);
  function reset() { group = ''; doctor = ''; stars = 'all'; source = ''; q = ''; shown = pageSize; }

  // ---- metrics ----
  let n = $derived(filtered.length);
  let avg = $derived(n ? filtered.reduce((s, r) => s + r.rating, 0) / n : 0);
  let dist = $derived([5, 4, 3, 2, 1].map((k) => ({ k, c: noStars.filter((r) => r.rating === k).length })));
  let distMax = $derived(Math.max(1, ...dist.map((d) => d.c)));
  let fiveShare = $derived(n ? Math.round((filtered.filter((r) => r.rating === 5).length / n) * 100) : 0);
  let visitedShare = $derived(n ? Math.round((filtered.filter((r) => r.visited).length / n) * 100) : 0);
  let bySource = $derived(SOURCES.map((s) => {
    const list = noSource.filter((r) => r.source === s);
    return { s, c: list.length, avg: list.length ? list.reduce((t, r) => t + r.rating, 0) / list.length : 0 };
  }));

  // Last 12 months, ending with the newest review's month.
  const MONTHS = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
  const MONTHS_FULL = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
  const last = reviews.reduce((m, r) => (r.date > m ? r.date : m), '0000-00');
  const ly = +last.slice(0, 4), lm = +last.slice(5, 7) - 1;
  const months = Array.from({ length: 12 }, (_, i) => {
    const t = ly * 12 + lm - 11 + i;
    const y = Math.floor(t / 12), m = t % 12;
    return { key: `${y}-${String(m + 1).padStart(2, '0')}`, label: MONTHS[m], full: `${MONTHS_FULL[m]} ${y}`, newYear: m === 0 };
  });
  let monthly = $derived(months.map((mo) => {
    const list = filtered.filter((r) => r.date.startsWith(mo.key));
    return { ...mo, c: list.length, avg: list.length ? list.reduce((t, r) => t + r.rating, 0) / list.length : 0 };
  }));
  let mMax = $derived(Math.max(...monthly.map((m) => m.c)));
  let yTop = $derived(mMax <= 4 ? 4 : Math.ceil(mMax / 4) * 4);
  let inYear = $derived(monthly.reduce((t, m) => t + m.c, 0));

  let cw = $state(720);
  const CH = 200, PL = 30, PR = 8, PT = 22, PB = 28;
  let band = $derived((Math.max(cw, 280) - PL - PR) / 12);
  let barW = $derived(Math.min(36, band * 0.58));
  const yOf = (v: number, top: number) => PT + (CH - PT - PB) * (1 - v / top);
  let hover = $state(-1);

  const fmt = (x: number) => x.toLocaleString('ru-RU', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const word = (k: number) => { const m10 = k % 10, m100 = k % 100; return m10 === 1 && m100 !== 11 ? 'отзыв' : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? 'отзыва' : 'отзывов'; };
  const doctorName = $derived(doctorsInGroup.find(([id]) => id === doctor)?.[1] ?? reviews.find((r) => r.doctor?.id === doctor)?.doctor?.name ?? '');
  const starsFor = (k: number) => (k === 5 ? '5' : k === 4 ? '4' : 'low');
  function pickStars(k: number) { const v = starsFor(k); stars = stars === v ? 'all' : v; again(); }
  function pickSource(s: string) { source = source === s ? '' : s; again(); }
</script>

<div class="rd">
  <div class="rd-tiles">
    <section class="rd-tile rd-score" aria-labelledby="rd-score-{uid}">
      <h2 class="rd-tile__t" id="rd-score-{uid}">Средняя оценка</h2>
      <p class="rd-score__n"><span class="a-num">{n ? fmt(avg) : '—'}</span><span class="rd-score__of">из 5</span></p>
      <span class="a-stars rd-score__stars" style:--v={avg / 5} aria-hidden="true"></span>
      <p class="rd-score__c">{n} {word(n)}{#if doctorName}<span>Врач: {doctorName}</span>{/if}</p>
      <dl class="rd-kv">
        <div><dt>Оценка 5</dt><dd>{fiveShare}%</dd></div>
        <div><dt>Приём подтверждён</dt><dd>{visitedShare}%</dd></div>
      </dl>
    </section>

    <section class="rd-tile rd-dist" aria-labelledby="rd-dist-{uid}">
      <h2 class="rd-tile__t" id="rd-dist-{uid}">Распределение оценок</h2>
      <ul class="rd-bars">
        {#each dist as d}
          <li>
            <button type="button" aria-pressed={stars === starsFor(d.k) && (d.k >= 4 || stars === 'low')} onclick={() => pickStars(d.k)}>
              <span class="rd-bars__k">{d.k}<span aria-hidden="true"> ★</span></span>
              <span class="rd-bars__track" aria-hidden="true"><span style:width={`${(d.c / distMax) * 100}%`}></span></span>
              <span class="rd-bars__c">{d.c}</span>
              <span class="a-sr">{word(d.c)} с оценкой {d.k}. Показать {d.k >= 4 ? `только оценку ${d.k}` : 'оценки 3 и ниже'}</span>
            </button>
          </li>
        {/each}
      </ul>
      <p class="rd-tile__hint">Нажмите на строку, чтобы отфильтровать ленту</p>
    </section>

    <section class="rd-tile rd-src" aria-labelledby="rd-src-{uid}">
      <h2 class="rd-tile__t" id="rd-src-{uid}">Источники</h2>
      <p class="rd-srcs__head" aria-hidden="true"><span>Площадка</span><span>Отзывов</span><span>Оценка</span></p>
      <ul class="rd-srcs">
        {#each bySource as s}
          <li>
            <button type="button" aria-pressed={source === s.s} onclick={() => pickSource(s.s)}>
              <span class="rd-srcs__name">{s.s}</span>
              <span class="rd-srcs__c">{s.c}<span class="a-sr"> {word(s.c)}</span></span>
              <span class="rd-srcs__avg">{s.c ? fmt(s.avg) : '—'}<span class="a-sr"> средняя оценка</span></span>
              <span class="rd-srcs__track" aria-hidden="true"><span style:width={`${noSource.length ? (s.c / noSource.length) * 100 : 0}%`}></span></span>
            </button>
          </li>
        {/each}
      </ul>
    </section>

    <section class="rd-tile rd-chart" aria-labelledby="rd-chart-{uid}">
      <div class="rd-chart__head">
        <h2 class="rd-tile__t" id="rd-chart-{uid}">Отзывы по месяцам</h2>
        <p class="rd-chart__sum"><b>{inYear}</b> за 12 месяцев</p>
      </div>
      <div class="rd-chart__box" bind:clientWidth={cw}>
        <svg width="100%" height={CH} viewBox={`0 0 ${Math.max(cw, 280)} ${CH}`} aria-hidden="true" focusable="false" onpointerleave={() => (hover = -1)}>
          {#each [0, yTop / 2, yTop] as v}
            <line x1={PL} x2={Math.max(cw, 280) - PR} y1={yOf(v, yTop)} y2={yOf(v, yTop)} class="rd-grid" class:rd-grid--base={v === 0} />
            <text x={PL - 8} y={yOf(v, yTop) + 4} class="rd-ylab">{v}</text>
          {/each}
          {#each monthly as m, i}
            {@const x = PL + band * i + (band - barW) / 2}
            {@const y = yOf(m.c, yTop)}
            <g class="rd-col" class:is-last={i === 11} class:is-hover={hover === i} onpointerenter={() => (hover = i)} role="presentation">
              <rect x={PL + band * i} y={PT - 12} width={band} height={CH - PT - PB + 12} class="rd-hit" />
              {#if m.newYear && i > 0}<line x1={PL + band * i} x2={PL + band * i} y1={PT - 6} y2={CH - PB + 18} class="rd-year" />{/if}
              <rect {x} y={m.c ? y : CH - PB - 1} width={barW} height={m.c ? CH - PB - y : 1} class="rd-bar" />
              {#if m.c}<text x={x + barW / 2} y={y - 6} class="rd-vlab">{m.c}</text>{/if}
              <text x={x + barW / 2} y={CH - 8} class="rd-xlab">{m.label}</text>
            </g>
          {/each}
        </svg>
        {#if hover >= 0}
          {@const m = monthly[hover]}
          <p class="rd-tip" style:left={`${Math.min(Math.max(PL + band * hover + band / 2, 80), Math.max(cw, 280) - 80)}px`} aria-hidden="true">
            <b>{m.full}</b><span>{m.c} {word(m.c)}{m.c ? `, средняя ${fmt(m.avg)}` : ''}</span>
          </p>
        {/if}
      </div>
      <div class="a-sr"><table>
        <caption>Количество отзывов по месяцам</caption>
        <thead><tr><th scope="col">Месяц</th><th scope="col">Отзывов</th><th scope="col">Средняя оценка</th></tr></thead>
        <tbody>{#each monthly as m}<tr><th scope="row">{m.full}</th><td>{m.c}</td><td>{m.c ? fmt(m.avg) : 'нет'}</td></tr>{/each}</tbody>
      </table></div>
      <p class="rd-tile__hint"><span class="rd-legend" aria-hidden="true"></span>{months[11].full}: месяц ещё идёт</p>
    </section>
  </div>

  <p class="rd-demo">В макете отзывы — примеры. На сайте будут настоящие отзывы пациентов со ссылкой на источник.</p>

  <div class="rd-filters" role="search" aria-label="Фильтр отзывов">
    <label class="a-field rd-f-q">
      <span class="a-label">Поиск по тексту</span>
      <input class="a-input" type="search" bind:value={q} oninput={again} placeholder="Например, брекеты" autocomplete="off" />
    </label>
    <label class="a-field">
      <span class="a-label">Направление</span>
      <select class="a-select" bind:value={group} onchange={() => { doctor = ''; again(); }}>
        <option value="">Все</option>
        {#each groups as g}<option value={g.id}>{g.title}</option>{/each}
      </select>
    </label>
    <label class="a-field">
      <span class="a-label">Врач</span>
      <select class="a-select" bind:value={doctor} onchange={again}>
        <option value="">Все врачи</option>
        {#each doctorsInGroup as [id, name]}<option value={id}>{name}</option>{/each}
      </select>
    </label>
    <label class="a-field">
      <span class="a-label">Где оставлен</span>
      <select class="a-select" bind:value={source} onchange={again}>
        <option value="">Везде</option>
        {#each SOURCES as s}<option value={s}>{s}</option>{/each}
      </select>
    </label>
    <fieldset class="rd-f-stars">
      <legend class="a-label">Оценка</legend>
      <div class="rd-seg">
        {#each [['all', 'Все'], ['5', '5'], ['4', '4'], ['low', '3 и ниже']] as [v, l]}
          <label class:is-on={stars === v}><input type="radio" name="rd-stars-{uid}" value={v} bind:group={stars} onchange={again} />{l}{#if v === '5' || v === '4'}<span aria-hidden="true"> ★</span><span class="a-sr"> звёзд</span>{/if}</label>
        {/each}
      </div>
    </fieldset>
    <label class="a-field">
      <span class="a-label">Порядок</span>
      <select class="a-select" bind:value={sort}>
        <option value="new">Сначала новые</option>
        <option value="old">Сначала старые</option>
        <option value="low">Сначала с низкой оценкой</option>
      </select>
    </label>
  </div>

  <div class="rd-status">
    <p role="status" aria-live="polite">{n ? `Показано ${visible.length} из ${n}` : 'Отзывов не найдено'}</p>
    {#if active}<button type="button" class="rd-reset" onclick={reset}>Сбросить фильтры</button>{/if}
  </div>

  {#if n === 0}
    <div class="rd-empty a-panel">
      <p>С такими условиями отзывов нет. Уберите часть фильтров или посмотрите все отзывы.</p>
      <button type="button" class="a-btn a-btn--line" onclick={reset}>Показать все отзывы</button>
    </div>
  {:else}
    <ul class="rd-feed">
      {#each visible as r (r.id)}
        <li class="rd-item">
          <div class="rd-item__meta">
            <time datetime={r.date}>{r.dateText}</time>
            <span>{r.source}</span>
            {#if r.visited}<span class="rd-item__ok">Приём подтверждён</span>{/if}
          </div>
          <div class="rd-item__main">
            <p class="rd-item__head"><span class="a-stars" style:--v={r.rating / 5} aria-hidden="true"></span><span class="a-sr">Оценка {r.rating} из 5.</span><b>{r.name}</b></p>
            <p class="rd-item__text">{r.text}</p>
          </div>
          {#if r.doctor}
            <div class="rd-doc">
              <a class="rd-doc__photo" href={r.doctor.href} tabindex="-1" aria-hidden="true">
                {#if r.doctor.photo}<img src={r.doctor.photo} alt="" width="40" height="40" loading="lazy" />{:else}<span>{r.doctor.initials}</span>{/if}
              </a>
              <p class="rd-doc__who"><a href={r.doctor.href}>{r.doctor.name}</a><span title={r.doctor.role}>{r.doctor.role}</span></p>
              <a class="a-btn a-btn--rec rd-doc__book" href={`${r.doctor.href}#booking`}>Записаться<span class="a-sr"> к врачу {r.doctor.name}</span></a>
            </div>
          {:else}
            <p class="rd-doc rd-doc--clinic">Отзыв о клинике</p>
          {/if}
        </li>
      {/each}
    </ul>
    {#if n > shown}
      <button type="button" class="a-btn a-btn--line rd-more" onclick={() => (shown += pageSize)}>Показать ещё {Math.min(pageSize, n - shown)}</button>
    {/if}
  {/if}
</div>

<style>
  .rd { display: grid; gap: 16px; }
  .rd-tiles { display: grid; grid-template-columns: minmax(0, 3fr) minmax(0, 4fr) minmax(0, 5fr); gap: 12px; }
  .rd-tile { display: grid; align-content: start; gap: 12px; padding: 18px 20px; background: var(--a-panel); border: 1px solid var(--a-line); border-radius: var(--a-r2); position: relative; min-width: 0; }
  .rd-tile::before { content: ''; position: absolute; left: -1px; top: -1px; width: 24px; height: 2px; background: var(--a-blue-ink); }
  .rd-tile__t { font: 500 0.875rem/1.3 var(--a-sans); color: var(--a-ink-2); }
  .rd-tile__hint { font-size: 0.75rem; color: var(--a-muted); }
  .rd-legend { display: inline-block; width: 10px; height: 10px; margin-right: 8px; vertical-align: -1px; background: var(--a-signal); }

  .rd-score::before { background: var(--a-signal); }
  .rd-score__n { display: flex; align-items: baseline; gap: 8px; }
  .rd-score__n .a-num { font-size: clamp(2.75rem, 2rem + 2vw, 3.75rem); line-height: 1; }
  .rd-score__of { color: var(--a-muted); }
  .rd-score__stars { --size: 20px; }
  .rd-score__c { display: grid; gap: 2px; font-weight: 600; }
  .rd-score__c span { font-size: 0.8125rem; font-weight: 400; color: var(--a-muted); }
  .rd-kv { display: grid; grid-template-columns: 1fr 1fr; margin: 4px 0 0; border-top: 1px solid var(--a-line); }
  .rd-kv div { padding-top: 10px; }
  .rd-kv div + div { padding-left: 12px; border-left: 1px solid var(--a-line); }
  .rd-kv dt { font-size: 0.75rem; color: var(--a-muted); }
  .rd-kv dd { margin: 0; font-weight: 600; font-size: 1.125rem; }

  .rd-bars { display: grid; gap: 2px; }
  .rd-bars button, .rd-srcs button { width: 100%; border: 0; background: none; color: var(--a-ink); cursor: pointer; text-align: left; border-radius: var(--a-r1); transition: background-color 0.15s var(--a-ease); }
  .rd-bars button { display: grid; grid-template-columns: 34px minmax(0, 1fr) 36px; align-items: center; gap: 10px; min-height: 34px; padding: 0 6px; }
  .rd-bars button:hover, .rd-srcs button:hover { background: var(--a-panel-2); }
  .rd-bars button[aria-pressed='true'], .rd-srcs button[aria-pressed='true'] { background: rgba(232, 108, 0, 0.12); box-shadow: inset 2px 0 0 var(--a-signal); }
  .rd-bars__k { font-weight: 600; font-size: 0.875rem; }
  .rd-bars__k span { color: var(--a-signal); }
  .rd-bars__track, .rd-srcs__track { display: block; height: 8px; background: var(--a-bg); border: 1px solid var(--a-line); border-radius: 1px; overflow: hidden; }
  .rd-bars__track span, .rd-srcs__track span { display: block; height: 100%; background: var(--a-blue); }
  .rd-bars li:first-child .rd-bars__track span { background: var(--a-signal); }
  .rd-bars__c { text-align: right; font-size: 0.875rem; color: var(--a-ink-2); }
  @media (prefers-reduced-motion: no-preference) { .rd-bars__track span, .rd-srcs__track span { transition: width 0.35s var(--a-ease); } }

  .rd-srcs { display: grid; gap: 2px; }
  .rd-srcs button { display: grid; grid-template-columns: minmax(0, 1fr) 56px 48px; grid-template-areas: 'n c a' 't t t'; align-items: center; gap: 4px 10px; padding: 6px 6px 8px; min-height: 44px; }
  .rd-srcs__head { display: grid; grid-template-columns: minmax(0, 1fr) 56px 48px; gap: 10px; padding: 0 6px; margin-bottom: -6px; font-size: 0.75rem; color: var(--a-muted); }
  .rd-srcs__head span + span { text-align: right; }
  .rd-srcs__name { grid-area: n; font-size: 0.9375rem; }
  .rd-srcs__c { grid-area: c; text-align: right; font-weight: 600; font-size: 0.875rem; }
  .rd-srcs__avg { grid-area: a; text-align: right; font-size: 0.875rem; color: var(--a-signal-hi); }
  .rd-srcs__track { grid-area: t; height: 4px; }

  .rd-chart { grid-column: 1 / -1; }
  .rd-chart__head { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; }
  .rd-chart__sum { font-size: 0.875rem; color: var(--a-muted); }
  .rd-chart__sum b { color: var(--a-ink); font-weight: 600; }
  .rd-chart__box { position: relative; min-width: 0; }
  .rd-chart__box svg { display: block; overflow: visible; }
  .rd-grid { stroke: var(--a-line); stroke-width: 1; stroke-dasharray: 2 4; }
  .rd-grid--base { stroke: var(--a-line-2); stroke-dasharray: none; }
  .rd-ylab { fill: var(--a-muted); font-size: 11px; text-anchor: end; font-variant-numeric: tabular-nums; }
  .rd-xlab { fill: var(--a-muted); font-size: 11.5px; text-anchor: middle; }
  .rd-vlab { fill: var(--a-ink-2); font-size: 11.5px; font-weight: 600; text-anchor: middle; font-variant-numeric: tabular-nums; }
  .rd-year { stroke: var(--a-line-2); stroke-width: 1; }
  .rd-hit { fill: transparent; }
  .rd-bar { fill: var(--a-blue); transition: fill 0.15s var(--a-ease); }
  .rd-col.is-last .rd-bar { fill: var(--a-signal); }
  .rd-col.is-hover .rd-bar { fill: var(--a-blue-ink); }
  .rd-col.is-hover .rd-hit { fill: rgba(169, 187, 255, 0.05); }
  .rd-col.is-hover .rd-xlab { fill: var(--a-ink); }
  .rd-tip { position: absolute; top: -6px; transform: translateX(-50%); display: grid; gap: 1px; padding: 6px 10px; border: 1px solid var(--a-line-2); border-radius: var(--a-r1); background: var(--a-bg); font-size: 0.8125rem; white-space: nowrap; pointer-events: none; }
  .rd-tip span { color: var(--a-ink-2); }

  .rd-demo { font-size: 0.8125rem; color: var(--a-muted); }

  .rd-filters { display: grid; grid-template-columns: minmax(0, 1.6fr) repeat(3, minmax(0, 1fr)) auto minmax(0, 1.1fr); gap: 12px; align-items: end; margin-top: 16px; padding: 16px; background: var(--a-bg-2); border: 1px solid var(--a-line-2); border-radius: var(--a-r2); }
  .rd-f-stars { margin: 0; padding: 0; border: 0; min-width: 0; }
  .rd-f-stars legend { padding: 0; margin-bottom: 6px; }
  .rd-seg { display: flex; border: 1px solid var(--a-ctl); border-radius: var(--a-r2); overflow: hidden; }
  .rd-seg label { position: relative; display: flex; align-items: center; justify-content: center; min-height: 42px; padding: 0 12px; font-size: 0.875rem; color: var(--a-ink-2); cursor: pointer; white-space: nowrap; transition: background-color 0.15s var(--a-ease), color 0.15s var(--a-ease); }
  .rd-seg label + label { border-left: 1px solid var(--a-ctl); }
  .rd-seg label span[aria-hidden] { color: var(--a-signal); margin-left: 3px; }
  .rd-seg label:hover { background: var(--a-panel-2); color: var(--a-ink); }
  .rd-seg label.is-on { background: var(--a-ink); color: var(--a-bg); }
  .rd-seg input { position: absolute; opacity: 0; width: 1px; height: 1px; }
  .rd-seg label:has(input:focus-visible) { outline: 2px solid var(--a-focus); outline-offset: -2px; }

  .rd-status { display: flex; align-items: center; gap: 16px; min-height: 40px; padding-bottom: 10px; border-bottom: 1px solid var(--a-line-2); }
  .rd-status p { font-weight: 600; }
  .rd-reset { min-height: 40px; border: 0; background: none; padding: 0 4px; color: var(--a-blue-ink); text-decoration: underline; text-underline-offset: 0.2em; cursor: pointer; }

  .rd-feed { display: grid; }
  .rd-item { display: grid; grid-template-columns: 150px minmax(0, 1fr) 300px; gap: 24px; padding-block: 20px; border-bottom: 1px solid var(--a-line); }
  .rd-item__meta { display: grid; align-content: start; gap: 4px; font-size: 0.8125rem; color: var(--a-muted); }
  .rd-item__meta time { font-size: 0.875rem; color: var(--a-ink); font-weight: 500; }
  .rd-item__ok { color: var(--a-ok); }
  .rd-item__main { display: grid; gap: 8px; align-content: start; }
  .rd-item__head { display: flex; align-items: center; gap: 12px; }
  .rd-item__text { color: var(--a-ink-2); line-height: 1.55; max-width: 68ch; text-wrap: pretty; }
  .rd-doc { display: grid; grid-template-columns: 40px minmax(0, 1fr); gap: 8px 12px; align-content: start; padding-left: 20px; border-left: 1px solid var(--a-line); }
  .rd-doc--clinic { display: block; font-size: 0.875rem; color: var(--a-muted); }
  .rd-doc__photo { display: grid; place-items: center; width: 40px; height: 40px; border-radius: var(--a-r2); overflow: hidden; background: var(--a-panel-2); color: var(--a-blue-ink); font-size: 0.8125rem; font-weight: 600; text-decoration: none; }
  .rd-doc__photo img { width: 100%; height: 100%; object-fit: cover; object-position: 50% 15%; }
  .rd-doc__who { display: grid; min-width: 0; line-height: 1.3; }
  .rd-doc__who a { color: var(--a-ink); font-weight: 600; font-size: 0.9375rem; text-decoration: none; }
  .rd-doc__who a:hover { text-decoration: underline; }
  .rd-doc__who span { font-size: 0.8125rem; color: var(--a-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .rd-doc__book { grid-column: 2; justify-self: start; min-height: 40px; }
  .rd-more { display: flex; margin: 20px auto 0; }
  .rd-empty { display: grid; gap: 14px; justify-items: start; padding: 24px; }

  @media (max-width: 1239px) {
    .rd-filters { grid-template-columns: repeat(3, minmax(0, 1fr)); }
    .rd-f-q { grid-column: span 2; }
    .rd-item { grid-template-columns: 130px minmax(0, 1fr) 260px; gap: 20px; }
  }
  @media (max-width: 1023px) {
    .rd-tiles { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
    .rd-src { grid-column: 1 / -1; }
    .rd-item { grid-template-columns: minmax(0, 1fr); gap: 12px; }
    .rd-item__meta { display: flex; flex-wrap: wrap; gap: 4px 12px; }
    .rd-doc { padding: 12px 0 0; border-left: 0; border-top: 1px solid var(--a-line); grid-template-columns: 40px minmax(0, 1fr) auto; align-items: center; }
    .rd-doc__book { grid-column: auto; }
  }
  @media (max-width: 700px) {
    .rd-tiles { grid-template-columns: minmax(0, 1fr); }
    .rd-tile { padding: 16px; }
    .rd-filters { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); padding: 14px; }
    .rd-f-q, .rd-f-stars { grid-column: 1 / -1; }
    .rd-f-stars { order: 2; }
    .rd-seg label { flex: 1 1 auto; min-height: 44px; padding: 0 8px; }
    .rd-bars button { min-height: 40px; }
    .rd-doc { grid-template-columns: 40px minmax(0, 1fr); }
    .rd-doc__book { grid-column: 1 / -1; justify-self: stretch; min-height: 44px; }
  }
</style>
