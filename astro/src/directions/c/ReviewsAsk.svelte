<script lang="ts">
  // Direction C reviews: "Сводка помощника" counts what patients mention (keyword rules over the texts),
  // a click on a topic filters the reviews and highlights the words. Plus total, distribution, filters and sorting.
  // Data in the previews is DEMO; the real site feeds genuine reviews with links to their source.
  import { onMount } from 'svelte';
  export interface CReview {
    id: string; name: string; date: string; dateText: string; rating: number; text: string; source: string; visited: boolean;
    doctor: { id: string; name: string; role: string; href: string; photo: string | null; initials: string; groups: string[] } | null;
  }
  let { reviews, groups, topics, pageSize = 10 }: { reviews: CReview[]; groups: { id: string; title: string }[]; topics: { id: string; title: string; re: string }[]; pageSize?: number } = $props();

  let group = $state('');
  let doctor = $state('');
  let stars = $state<'all' | '5' | '4' | 'low'>('all');
  let source = $state('');
  let q = $state('');
  let sort = $state<'new' | 'old' | 'low'>('new');
  let topic = $state('');
  let shown = $state(pageSize);
  let filtersOpen = $state(true);

  onMount(() => {
    const p = new URLSearchParams(location.search);
    doctor = p.get('doctor') ?? '';
    group = p.get('group') ?? '';
    topic = p.get('topic') ?? '';
    filtersOpen = matchMedia('(min-width: 1024px)').matches;
  });

  const norm = (s: string) => s.toLowerCase().replace(/ё/g, 'е');
  const reOf = (id: string) => { const t = topics.find((x) => x.id === id); return t ? new RegExp(t.re, 'i') : null; };
  const doctorsInGroup = $derived.by(() => {
    const m = new Map<string, string>();
    for (const r of reviews) if (r.doctor && (!group || r.doctor.groups.includes(group))) m.set(r.doctor.id, r.doctor.name);
    return [...m].sort((a, b) => a[1].localeCompare(b[1], 'ru'));
  });
  const sources = [...new Set(reviews.map((r) => r.source))];

  // Everything except the topic: the topic counts follow the other filters.
  let base = $derived.by(() => {
    const words = norm(q).split(/\s+/).filter(Boolean);
    return reviews.filter((r) => {
      if (group && !r.doctor?.groups.includes(group)) return false;
      if (doctor && r.doctor?.id !== doctor) return false;
      if (stars === '5' && r.rating !== 5) return false;
      if (stars === '4' && r.rating !== 4) return false;
      if (stars === 'low' && r.rating > 3) return false;
      if (source && r.source !== source) return false;
      if (words.length) { const hay = norm(r.text + ' ' + (r.doctor ? r.doctor.name + ' ' + r.doctor.role : '')); if (!words.every((w) => hay.includes(w.length > 4 ? w.slice(0, -1) : w))) return false; }
      return true;
    });
  });
  let counts = $derived(topics.map((t) => { const re = new RegExp(t.re, 'i'); return { ...t, count: base.filter((r) => re.test(r.text)).length }; }).sort((a, b) => b.count - a.count));
  let maxCount = $derived(Math.max(1, ...counts.map((c) => c.count)));
  let filtered = $derived.by(() => {
    const re = topic ? reOf(topic) : null;
    const list = re ? base.filter((r) => re.test(r.text)) : base;
    if (sort === 'old') return list.toSorted((a, b) => a.date.localeCompare(b.date));
    if (sort === 'low') return list.toSorted((a, b) => a.rating - b.rating || b.date.localeCompare(a.date));
    return list.toSorted((a, b) => b.date.localeCompare(a.date));
  });
  let visible = $derived(filtered.slice(0, shown));
  let filterCount = $derived([group, doctor, stars !== 'all', source, q].filter(Boolean).length);
  let active = $derived(!!(group || doctor || stars !== 'all' || source || q || topic));
  let avg = $derived(filtered.length ? filtered.reduce((s, r) => s + r.rating, 0) / filtered.length : 0);
  let dist = $derived([5, 4, 3, 2, 1].map((n) => ({ n, c: filtered.filter((r) => r.rating === n).length })));
  const fmt = (n: number) => n.toLocaleString('ru-RU', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const word = (n: number) => { const m10 = n % 10, m100 = n % 100; return m10 === 1 && m100 !== 11 ? 'отзыв' : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? 'отзыва' : 'отзывов'; };
  const doctorName = $derived(reviews.find((r) => r.doctor?.id === doctor)?.doctor?.name ?? '');
  const topicTitle = $derived(topics.find((t) => t.id === topic)?.title ?? '');

  // Text split into plain and highlighted parts for the chosen topic.
  function parts(text: string) {
    const t = topics.find((x) => x.id === topic);
    if (!t) return [{ s: text, m: false }];
    const re = new RegExp(`([а-яёa-z-]*(?:${t.re})[а-яёa-z]*)`, 'gi');
    return text.split(re).filter(Boolean).map((s) => ({ s, m: new RegExp(t.re, 'i').test(s) }));
  }
  function reset() { group = ''; doctor = ''; stars = 'all'; source = ''; q = ''; topic = ''; shown = pageSize; }
  const again = () => (shown = pageSize);
  function toggleTopic(id: string) { topic = topic === id ? '' : id; again(); }
</script>

<div class="rv">
  <section class="rv-summary" aria-labelledby="rv-sum-t">
    <div class="c-says rv-summary__talk">
      <span class="c-orb c-orb--s" aria-hidden="true"><span class="c-orb__glow"></span><span class="c-orb__core"></span></span>
      <div class="c-bubble rv-summary__b">
        <h2 id="rv-sum-t" class="rv-summary__t">Сводка помощника</h2>
        <p class="rv-summary__lead">
          Я посчитал {base.length} {word(base.length)}{#if doctorName}{' '}о враче {doctorName}{/if}. Чаще всего пациенты отмечают:
        </p>
        <ul class="rv-topics" aria-label="Темы отзывов: нажмите, чтобы показать только их">
          {#each counts as t (t.id)}
            <li>
              <button type="button" class="rv-topic" aria-pressed={topic === t.id} disabled={!t.count && topic !== t.id} style={`--w:${0.4 + 0.6 * (t.count / maxCount)}`} onclick={() => toggleTopic(t.id)}>
                {t.title}<span class="rv-topic__n">{t.count}</span>
              </button>
            </li>
          {/each}
        </ul>
        <p class="c-honest">В макете темы посчитаны по ключевым словам в отзывах-примерах. На сайте сводку соберёт ИИ-помощник по настоящим отзывам.</p>
      </div>
    </div>
    <div class="rv-score" aria-label="Итог по отзывам">
      <p class="rv-score__n"><b>{filtered.length ? fmt(avg) : '—'}</b><span>из 5</span></p>
      <span class="c-stars rv-score__stars" style={`--v:${avg / 5}`} aria-hidden="true"></span>
      <p class="rv-score__c">{filtered.length} {word(filtered.length)}</p>
      <ul class="rv-dist" aria-label="Распределение оценок">
        {#each dist as d}
          <li>
            <span>{d.n}</span>
            <span class="rv-dist__bar" aria-hidden="true"><span style:width={`${filtered.length ? (d.c / filtered.length) * 100 : 0}%`}></span></span>
            <span class="rv-dist__c">{d.c}<span class="c-sr"> {word(d.c)} с оценкой {d.n}</span></span>
          </li>
        {/each}
      </ul>
    </div>
  </section>

  <div class="rv-body">
    <details class="rv-filters" bind:open={filtersOpen}>
      <summary class="rv-filters__t">Фильтры и порядок{#if filterCount}<span class="rv-filters__n">{filterCount}</span>{/if}</summary>
      <div class="rv-filters__in" role="search" aria-label="Фильтр отзывов">
      <label class="rv-field">
        <span>Поиск по тексту</span>
        <input type="search" bind:value={q} oninput={again} placeholder="Например, брекеты" autocomplete="off" />
      </label>
      <label class="rv-field">
        <span>Направление</span>
        <select bind:value={group} onchange={() => { doctor = ''; again(); }}>
          <option value="">Все</option>
          {#each groups as g}<option value={g.id}>{g.title}</option>{/each}
        </select>
      </label>
      <label class="rv-field">
        <span>Врач</span>
        <select bind:value={doctor} onchange={again}>
          <option value="">Все врачи</option>
          {#each doctorsInGroup as [id, name]}<option value={id}>{name}</option>{/each}
        </select>
      </label>
      <label class="rv-field">
        <span>Где оставлен</span>
        <select bind:value={source} onchange={again}>
          <option value="">Везде</option>
          {#each sources as s}<option value={s}>{s}</option>{/each}
        </select>
      </label>
      <div class="rv-field">
        <span id="rv-stars">Оценка</span>
        <div class="rv-seg" role="radiogroup" aria-labelledby="rv-stars">
          {#each [['all', 'Все'], ['5', '5'], ['4', '4'], ['low', '3 и ниже']] as [v, l]}
            <button type="button" role="radio" aria-checked={stars === v} onclick={() => { stars = v as typeof stars; again(); }}>{#if v === '5' || v === '4'}<span aria-hidden="true">★ </span>{/if}{l}{#if v === '5' || v === '4'}<span class="c-sr"> звёзд</span>{/if}</button>
          {/each}
        </div>
      </div>
      <label class="rv-field">
        <span>Порядок</span>
        <select bind:value={sort}>
          <option value="new">Сначала новые</option>
          <option value="old">Сначала старые</option>
          <option value="low">Сначала с низкой оценкой</option>
        </select>
      </label>
      </div>
    </details>

    <div class="rv-main">
      <div class="rv-status">
        <p role="status" aria-live="polite">{filtered.length ? `Показано ${visible.length} из ${filtered.length}` : 'Отзывов не найдено'}{#if topicTitle}{`, тема «${topicTitle}»`}{/if}</p>
        {#if active}<button type="button" class="rv-reset" onclick={reset}>Сбросить фильтры</button>{/if}
      </div>

      {#if filtered.length === 0}
        <div class="rv-empty">
          <p>С такими условиями отзывов нет. Уберите часть фильтров или посмотрите все отзывы.</p>
          <button type="button" class="c-btn c-btn--line" onclick={reset}>Показать все отзывы</button>
        </div>
      {:else}
        <ul class="rv-list">
          {#each visible as r (r.id)}
            <li class="rv-item">
              <p class="rv-meta"><b>{r.name}</b><span><time datetime={r.date}>{r.dateText}</time>, {r.source}</span>{#if r.visited}<span class="rv-visited">Приём подтверждён</span>{/if}</p>
              <div class="rv-card">
                <div class="rv-bubble">
                  <p class="rv-stars"><span class="c-stars" style={`--v:${r.rating / 5}`} aria-hidden="true"></span><span class="c-sr">Оценка {r.rating} из 5</span></p>
                  <p class="rv-text">{#each parts(r.text) as p}{#if p.m}<mark>{p.s}</mark>{:else}{p.s}{/if}{/each}</p>
                </div>
                {#if r.doctor}
                  <div class="rv-doc">
                    <a class="rv-doc__photo" href={r.doctor.href} tabindex="-1" aria-hidden="true">{#if r.doctor.photo}<img src={r.doctor.photo} alt="" width="56" height="56" loading="lazy" />{:else}<span class="c-initials">{r.doctor.initials}</span>{/if}</a>
                    <p class="rv-doc__who"><span>Отзыв о враче</span><a href={r.doctor.href}>{r.doctor.name}</a></p>
                    <a class="rv-doc__book" href={`${r.doctor.href}#booking`}>Записаться<span class="c-sr"> к врачу {r.doctor.name}</span></a>
                  </div>
                {:else}
                  <p class="rv-doc rv-doc--clinic">Отзыв о клинике</p>
                {/if}
              </div>
            </li>
          {/each}
        </ul>
        {#if filtered.length > shown}
          <button type="button" class="c-btn c-btn--line rv-more" onclick={() => (shown += pageSize)}>Показать ещё {Math.min(pageSize, filtered.length - shown)}</button>
        {/if}
      {/if}
    </div>
  </div>
</div>

<style>
  .rv { display: grid; gap: clamp(28px, 4vw, 48px); }
  .rv-summary { display: grid; grid-template-columns: minmax(0, 1fr) 300px; gap: clamp(20px, 3vw, 40px); align-items: start; }
  .rv-summary__talk { align-items: start; }
  .rv-summary__talk > :global(.c-orb) { --orb: 48px; }
  .rv-summary__b { display: grid; gap: 14px; padding: clamp(20px, 2.5vw, 32px); }
  .rv-summary__t { font-size: clamp(1.375rem, 1.1rem + 0.8vw, 1.875rem); }
  .rv-summary__lead { margin: 0; font-size: 1.125rem; }
  .rv-topics { list-style: none; display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
  .rv-topic {
    display: inline-flex; align-items: center; gap: 10px; min-height: 44px; padding: 0 10px 0 18px; border: 0; border-radius: 999px; cursor: pointer;
    font-size: calc(0.9375rem + 0.5rem * var(--w)); font-weight: 600; background: color-mix(in srgb, var(--c-brand) calc(var(--w) * 14%), var(--c-surface)); color: var(--c-brand);
    box-shadow: inset 0 0 0 1.5px var(--c-brand-soft-2); transition: background-color 0.15s ease, color 0.15s ease;
  }
  .rv-topic:hover:not(:disabled) { box-shadow: inset 0 0 0 1.5px var(--c-brand); }
  .rv-topic[aria-pressed='true'] { background: var(--c-brand); color: #fff; box-shadow: none; }
  .rv-topic:disabled { opacity: 0.55; cursor: default; }
  .rv-topic__n { min-width: 32px; padding: 2px 8px; border-radius: 999px; background: var(--c-surface); color: var(--c-brand); font-size: 0.875rem; font-weight: 700; text-align: center; }

  .rv-score { display: grid; gap: 8px; padding: 24px; border-radius: var(--c-r-card); background: var(--c-surface); }
  .rv-score p { margin: 0; }
  .rv-score__n { display: flex; align-items: baseline; gap: 8px; }
  .rv-score__n b { font-size: 3.5rem; font-weight: 600; letter-spacing: -0.04em; line-height: 1; }
  .rv-score__n span { color: var(--c-muted); }
  .rv-score__stars { --size: 24px; }
  .rv-score__c { font-weight: 600; }
  .rv-dist { list-style: none; display: grid; gap: 6px; margin-top: 4px; }
  .rv-dist li { display: grid; grid-template-columns: 14px minmax(0, 1fr) 36px; align-items: center; gap: 10px; font-size: 0.875rem; }
  .rv-dist__bar { height: 8px; border-radius: 4px; background: var(--c-brand-soft); overflow: hidden; }
  .rv-dist__bar span { display: block; height: 100%; background: var(--c-accent); border-radius: inherit; }
  @media (prefers-reduced-motion: no-preference) { .rv-dist__bar span { transition: width 0.35s var(--c-ease); } }
  .rv-dist__c { text-align: right; color: var(--c-muted); }

  .rv-body { display: grid; grid-template-columns: 280px minmax(0, 1fr); gap: clamp(20px, 3vw, 40px); align-items: start; }
  .rv-filters { position: sticky; top: calc(var(--c-header-h) + 20px); padding: 8px 22px; border-radius: var(--c-r-card); background: var(--c-surface); }
  .rv-filters[open] { padding-bottom: 22px; }
  .rv-filters__t { display: flex; align-items: center; gap: 10px; min-height: 48px; font-size: 1.125rem; font-weight: 600; cursor: pointer; }
  .rv-filters__n { min-width: 26px; padding: 1px 8px; border-radius: 999px; background: var(--c-brand); color: #fff; font-size: 0.875rem; text-align: center; }
  .rv-filters__in { display: grid; gap: 16px; padding-top: 8px; }
  .rv-field { display: grid; gap: 8px; min-width: 0; }
  .rv-field > span:first-child { font-size: 0.875rem; font-weight: 600; }
  .rv-field input, .rv-field select { width: 100%; min-width: 0; min-height: 48px; padding: 0 14px; border: 0; border-radius: var(--c-r-s); background: var(--c-bg); font-size: 1rem; text-overflow: ellipsis; }
  .rv-field select { appearance: none; padding-right: 40px; background-image: linear-gradient(45deg, transparent 50%, currentColor 50%), linear-gradient(135deg, currentColor 50%, transparent 50%); background-position: calc(100% - 20px) 50%, calc(100% - 14px) 50%; background-size: 6px 6px; background-repeat: no-repeat; }
  .rv-seg { display: flex; flex-wrap: wrap; gap: 6px; }
  .rv-seg button { min-height: 44px; padding: 0 14px; border: 0; border-radius: 999px; background: var(--c-bg); font-weight: 500; cursor: pointer; white-space: nowrap; }
  .rv-seg button span[aria-hidden] { color: var(--c-accent); }
  .rv-seg button[aria-checked='true'] { background: var(--c-brand); color: #fff; }
  .rv-seg button[aria-checked='true'] span[aria-hidden] { color: inherit; }

  .rv-main { display: grid; gap: 20px; min-width: 0; }
  .rv-status { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 16px; min-height: 44px; }
  .rv-status p { margin: 0; font-weight: 600; }
  .rv-reset { min-height: 44px; border: 0; background: none; padding: 0 4px; color: var(--c-brand); font-weight: 600; text-decoration: underline; text-underline-offset: 0.2em; cursor: pointer; }
  .rv-list { list-style: none; display: grid; gap: 28px; }
  .rv-item { display: grid; gap: 8px; max-width: 760px; }
  /* One card: the patient's words on top, the doctor they are about attached underneath. */
  .rv-card { border-radius: var(--c-r-you); background: var(--c-surface); overflow: hidden; box-shadow: 0 1px 0 var(--c-line); }
  .rv-bubble { display: grid; gap: 8px; padding: 18px 22px 16px; background: var(--c-user); }
  .rv-bubble p { margin: 0; }
  .rv-stars { line-height: 0; }
  .rv-text { line-height: 1.55; }
  .rv-text mark { background: #ffd2a8; color: inherit; border-radius: 4px; padding: 0 2px; }
  .rv-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 12px; margin: 0; padding-left: 4px; font-size: 0.875rem; color: var(--c-muted); }
  .rv-meta b { color: var(--c-ink); }
  .rv-visited { padding: 2px 10px; border-radius: 999px; background: var(--c-ok-bg); color: var(--c-ok-ink); font-weight: 600; font-size: 0.8125rem; }
  .rv-doc { display: grid; grid-template-columns: 40px minmax(0, 1fr) auto; align-items: center; gap: 12px; padding: 10px 14px 10px 16px; margin: 0; }
  .rv-doc--clinic { display: block; font-size: 0.875rem; color: var(--c-muted); }
  .rv-doc__photo { display: block; width: 40px; height: 40px; border-radius: 50%; overflow: hidden; background: var(--c-brand-soft); }
  .rv-doc__photo img { width: 100%; height: 100%; object-fit: cover; object-position: 50% 15%; }
  .rv-doc__photo :global(.c-initials) { font-size: 0.875rem; }
  .rv-doc__who { display: grid; margin: 0; min-width: 0; line-height: 1.3; }
  .rv-doc__who span { font-size: 0.8125rem; color: var(--c-muted); }
  .rv-doc__who a { font-weight: 600; color: var(--c-ink); text-decoration: none; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .rv-doc__who a:hover { color: var(--c-brand); text-decoration: underline; }
  .rv-doc__book { display: inline-flex; align-items: center; min-height: 44px; padding: 0 16px; border-radius: 999px; background: var(--c-brand-soft); color: var(--c-brand); font-weight: 600; font-size: 0.9375rem; text-decoration: none; transition: background-color 0.15s ease; }
  .rv-doc__book:hover { background: var(--c-brand-soft-2); }
  .rv-doc__book:focus-visible { outline: 3px solid var(--c-focus); outline-offset: 2px; }  .rv-more { justify-self: center; }
  .rv-empty { display: grid; gap: 14px; justify-items: start; padding: 24px; border-radius: var(--c-r-card); background: var(--c-surface); }
  .rv-empty p { margin: 0; }

  @media (max-width: 1023px) {
    .rv-summary { grid-template-columns: minmax(0, 1fr); }
    .rv-score { grid-template-columns: auto minmax(0, 1fr); column-gap: 24px; }
    .rv-score__n, .rv-score__stars, .rv-score__c { grid-column: 1; }
    .rv-dist { grid-column: 2; grid-row: 1 / span 3; margin: 0; }
    .rv-body { grid-template-columns: minmax(0, 1fr); }
    .rv-filters { position: static; }
    .rv-filters__in { grid-template-columns: 1fr 1fr; }
    .rv-filters__in > :first-child { grid-column: 1 / -1; }
  }
  @media (max-width: 640px) {
    .rv-summary__talk { grid-template-columns: minmax(0, 1fr); }
    .rv-summary__talk > :global(.c-orb) { display: none; }
    .rv-topic { font-size: calc(0.875rem + 0.25rem * var(--w)); padding-left: 14px; }
    .rv-score { padding: 18px; }
    .rv-score__n b { font-size: 2.75rem; }
    .rv-score__stars { --size: 18px; }
    .rv-filters { padding: 4px 16px; }
    .rv-filters[open] { padding-bottom: 16px; }
    .rv-filters__in { grid-template-columns: 1fr; }
    .rv-doc__who a { white-space: normal; }
    .rv-bubble { padding: 16px 18px 14px; }
    .rv-doc { gap: 10px; padding: 8px 8px 8px 12px; }
    .rv-doc__book { padding: 0 14px; }
  }
</style>
