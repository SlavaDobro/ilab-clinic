<script lang="ts">
  // Reviews hub: summary, filters (direction, doctor, rating, source, text), sorting, "show more".
  // Data in the previews is DEMO; the real site feeds genuine reviews with links to their source.
  export interface HubReview {
    id: string; name: string; date: string; dateText: string; rating: number; text: string; source: string; visited: boolean;
    doctor: { id: string; name: string; role: string; href: string; photo: string | null; initials: string; groups: string[] } | null;
  }
  let {
    reviews,
    groups,
    pageSize = 10,
  }: { reviews: HubReview[]; groups: { id: string; title: string }[]; pageSize?: number } = $props();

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
  const sources = [...new Set(reviews.map((r) => r.source))];

  let filtered = $derived.by(() => {
    const words = norm(q).split(/\s+/).filter(Boolean);
    const list = reviews.filter((r) => {
      if (group && !r.doctor?.groups.includes(group)) return false;
      if (doctor && r.doctor?.id !== doctor) return false;
      if (stars === '5' && r.rating !== 5) return false;
      if (stars === '4' && r.rating !== 4) return false;
      if (stars === 'low' && r.rating > 3) return false;
      if (source && r.source !== source) return false;
      if (words.length) {
        const hay = norm(r.text + ' ' + (r.doctor ? r.doctor.name + ' ' + r.doctor.role : ''));
        if (!words.every((w) => hay.includes(w.length > 4 ? w.slice(0, -1) : w))) return false;
      }
      return true;
    });
    if (sort === 'old') return list.toSorted((a, b) => a.date.localeCompare(b.date));
    if (sort === 'low') return list.toSorted((a, b) => a.rating - b.rating || b.date.localeCompare(a.date));
    return list.toSorted((a, b) => b.date.localeCompare(a.date));
  });
  let visible = $derived(filtered.slice(0, shown));
  let active = $derived(!!(group || doctor || stars !== 'all' || source || q));

  // Summary follows the filters so a doctor's page of reviews shows that doctor's rating.
  let avg = $derived(filtered.length ? filtered.reduce((s, r) => s + r.rating, 0) / filtered.length : 0);
  let dist = $derived([5, 4, 3, 2, 1].map((n) => ({ n, c: filtered.filter((r) => r.rating === n).length })));
  const fmt = (n: number) => n.toLocaleString('ru-RU', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const word = (n: number) => { const m10 = n % 10, m100 = n % 100; return m10 === 1 && m100 !== 11 ? 'отзыв' : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? 'отзыва' : 'отзывов'; };
  const doctorName = $derived(doctorsInGroup.find(([id]) => id === doctor)?.[1] ?? reviews.find((r) => r.doctor?.id === doctor)?.doctor?.name ?? '');

  function reset() { group = ''; doctor = ''; stars = 'all'; source = ''; q = ''; shown = pageSize; }
  const again = () => (shown = pageSize);
</script>

<div class="rh">
  <aside class="rh-summary" aria-label="Итог по отзывам">
    <p class="rh-score"><span class="rh-score__n">{filtered.length ? fmt(avg) : '—'}</span><span class="rh-score__of">из 5</span></p>
    <span class="rh-stars rh-stars--big" style:--v={avg / 5} aria-hidden="true"></span>
    <p class="rh-count">{filtered.length} {word(filtered.length)}{#if doctorName}<span class="rh-count__doc">Врач: {doctorName}</span>{/if}</p>
    <ul class="rh-dist" aria-label="Распределение оценок">
      {#each dist as d}
        <li>
          <span class="rh-dist__n">{d.n}</span>
          <span class="rh-dist__bar" aria-hidden="true"><span style:width={`${filtered.length ? (d.c / filtered.length) * 100 : 0}%`}></span></span>
          <span class="rh-dist__c">{d.c}<span class="sr"> {word(d.c)} с оценкой {d.n}</span></span>
        </li>
      {/each}
    </ul>
    <p class="rh-note">В макете отзывы — примеры. На сайте будут настоящие отзывы пациентов со ссылкой на источник.</p>
  </aside>

  <div class="rh-main">
    <div class="rh-filters" role="search" aria-label="Фильтр отзывов">
      <label class="rh-field rh-field--q">
        <span class="rh-label">Поиск по тексту</span>
        <input type="search" bind:value={q} oninput={again} placeholder="Например, брекеты" autocomplete="off" />
      </label>
      <label class="rh-field">
        <span class="rh-label">Направление</span>
        <select bind:value={group} onchange={() => { doctor = ''; again(); }}>
          <option value="">Все</option>
          {#each groups as g}<option value={g.id}>{g.title}</option>{/each}
        </select>
      </label>
      <label class="rh-field">
        <span class="rh-label">Врач</span>
        <select bind:value={doctor} onchange={again}>
          <option value="">Все врачи</option>
          {#each doctorsInGroup as [id, name]}<option value={id}>{name}</option>{/each}
        </select>
      </label>
      <label class="rh-field">
        <span class="rh-label">Где оставлен</span>
        <select bind:value={source} onchange={again}>
          <option value="">Везде</option>
          {#each sources as s}<option value={s}>{s}</option>{/each}
        </select>
      </label>
      <div class="rh-row">
        <div class="rh-seg" role="radiogroup" aria-label="Оценка">
          {#each [['all', 'Все оценки'], ['5', '5'], ['4', '4'], ['low', '3 и ниже']] as [v, l]}
            <button type="button" role="radio" aria-checked={stars === v} class:is-on={stars === v} onclick={() => { stars = v as typeof stars; again(); }}>
              {#if v === '5' || v === '4'}<span aria-hidden="true">★ </span>{/if}{l}{#if v === '5' || v === '4'}<span class="sr"> звёзд</span>{/if}
            </button>
          {/each}
        </div>
        <label class="rh-sort">
          <span class="rh-label rh-label--inline">Порядок:</span>
          <select bind:value={sort}>
            <option value="new">Сначала новые</option>
            <option value="old">Сначала старые</option>
            <option value="low">Сначала с низкой оценкой</option>
          </select>
        </label>
      </div>
    </div>

    <div class="rh-status">
      <p role="status" aria-live="polite">{filtered.length ? `Показано ${visible.length} из ${filtered.length}` : 'Отзывов не найдено'}</p>
      {#if active}<button type="button" class="rh-reset" onclick={reset}>Сбросить фильтры</button>{/if}
    </div>

    {#if filtered.length === 0}
      <div class="rh-empty">
        <p>С такими условиями отзывов нет. Уберите часть фильтров или посмотрите все отзывы.</p>
        <button type="button" class="btn btn--ghost" onclick={reset}>Показать все отзывы</button>
      </div>
    {:else}
      <ul class="rh-list">
        {#each visible as r (r.id)}
          <li class="rh-card">
            <div class="rh-card__head">
              <p class="rh-card__who"><span class="rh-card__name">{r.name}</span>{#if r.visited}<span class="rh-card__visited">Приём подтверждён</span>{/if}</p>
              <p class="rh-card__meta"><time datetime={r.date}>{r.dateText}</time>, {r.source}</p>
            </div>
            <p class="rh-card__rating"><span class="rh-stars" style:--v={r.rating / 5} aria-hidden="true"></span><span class="sr">Оценка {r.rating} из 5</span></p>
            <p class="rh-card__text">{r.text}</p>
            {#if r.doctor}
              <div class="rh-doc">
                <a class="rh-doc__photo" href={r.doctor.href} tabindex="-1" aria-hidden="true">
                  {#if r.doctor.photo}<img src={r.doctor.photo} alt="" width="56" height="56" loading="lazy" />{:else}<span>{r.doctor.initials}</span>{/if}
                </a>
                <p class="rh-doc__who"><a href={r.doctor.href}>{r.doctor.name}</a><span>{r.doctor.role}</span></p>
                <a class="rh-doc__book" href={`${r.doctor.href}#booking`}>Записаться<span class="sr"> к врачу {r.doctor.name}</span></a>
              </div>
            {:else}
              <p class="rh-doc rh-doc--clinic">Отзыв о клинике</p>
            {/if}
          </li>
        {/each}
      </ul>
      {#if filtered.length > shown}
        <button type="button" class="btn btn--ghost rh-more" onclick={() => (shown += pageSize)}>Показать ещё {Math.min(pageSize, filtered.length - shown)}</button>
      {/if}
    {/if}
  </div>
</div>

<style>
  .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
  .rh { display: grid; grid-template-columns: 300px minmax(0, 1fr); gap: 40px; align-items: start; }
  .rh-summary { position: sticky; top: 96px; display: grid; gap: 12px; padding: 24px; border-radius: var(--radius-l, 20px); background: var(--surface, #fff); border: 1px solid var(--line, #dde4ee); }
  .rh-score { display: flex; align-items: baseline; gap: 8px; margin: 0; }
  .rh-score__n { font-family: var(--font-display, inherit); font-size: 3.5rem; font-weight: 700; line-height: 1; font-variant-numeric: tabular-nums; color: var(--ink, #13233a); }
  .rh-score__of { color: var(--muted, #4f5e72); }
  .rh-count { display: grid; gap: 2px; margin: 0; font-weight: 600; }
  .rh-count__doc { font-size: 0.875rem; font-weight: 500; color: var(--muted, #4f5e72); }
  /* Stars as one masked bar: --v is the filled share (0..1). */
  .rh-stars {
    --size: 18px; display: inline-block; width: calc(var(--size) * 5); height: var(--size);
    background: linear-gradient(90deg, var(--accent, #e86c00) calc(var(--v) * 100%), var(--star-off, #d5dce6) 0);
    -webkit-mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6L2.5 9.4l6.6-.8z'/%3E%3C/svg%3E") 0 0 / var(--size) var(--size) repeat-x;
            mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6L2.5 9.4l6.6-.8z'/%3E%3C/svg%3E") 0 0 / var(--size) var(--size) repeat-x;
  }
  .rh-stars--big { --size: 26px; }
  .rh-dist { list-style: none; margin: 4px 0 0; padding: 0; display: grid; gap: 6px; }
  .rh-dist li { display: grid; grid-template-columns: 14px minmax(0, 1fr) 32px; align-items: center; gap: 10px; font-size: 0.875rem; font-variant-numeric: tabular-nums; }
  .rh-dist__bar { height: 8px; border-radius: 4px; background: var(--tint, #e8eefa); overflow: hidden; }
  .rh-dist__bar span { display: block; height: 100%; background: var(--accent, #e86c00); border-radius: inherit; }
  @media (prefers-reduced-motion: no-preference) { .rh-dist__bar span { transition: width 0.3s cubic-bezier(0.2, 0, 0, 1); } }
  .rh-dist__c { text-align: right; color: var(--muted, #4f5e72); }
  .rh-note { margin: 8px 0 0; font-size: 0.8125rem; line-height: 1.45; color: var(--muted, #4f5e72); }

  .rh-main { display: grid; gap: 20px; min-width: 0; }
  .rh-filters { display: grid; grid-template-columns: minmax(0, 1.3fr) repeat(3, minmax(0, 1fr)); gap: 14px 16px; padding: 20px; border-radius: var(--radius-l, 20px); background: var(--surface, #fff); border: 1px solid var(--line, #dde4ee); }
  .rh-field { display: grid; gap: 6px; min-width: 0; }
  .rh-label { font-size: 0.875rem; font-weight: 600; color: var(--ink, #13233a); }
  .rh-label--inline { white-space: nowrap; }
  .rh-field input, .rh-field select, .rh-sort select {
    width: 100%; min-width: 0; min-height: 48px; padding: 0 14px; font: inherit; font-size: 1rem; color: var(--ink, #13233a);
    background: var(--bg, #f6f8fb); border: 1px solid var(--line-strong, #b9c5d6); border-radius: var(--radius-s, 10px); text-overflow: ellipsis;
  }
  .rh-field select, .rh-sort select { appearance: none; padding-right: 40px; background-image: linear-gradient(45deg, transparent 50%, currentColor 50%), linear-gradient(135deg, currentColor 50%, transparent 50%); background-position: calc(100% - 20px) 50%, calc(100% - 14px) 50%; background-size: 6px 6px; background-repeat: no-repeat; }
  .rh-field input:focus-visible, .rh-field select:focus-visible, .rh-sort select:focus-visible { outline: 3px solid var(--focus, #001a8b); outline-offset: 1px; }
  .rh-row { grid-column: 1 / -1; display: flex; flex-wrap: wrap; justify-content: space-between; gap: 12px; align-items: center; }
  .rh-seg { display: inline-flex; padding: 4px; gap: 4px; border-radius: 999px; background: var(--tint, #e8eefa); }
  .rh-seg button { min-height: 40px; padding: 0 16px; border: 0; border-radius: 999px; background: transparent; color: var(--ink, #13233a); font: inherit; font-weight: 500; cursor: pointer; white-space: nowrap; transition: background-color 0.15s ease, color 0.15s ease; }
  .rh-seg button span[aria-hidden] { color: var(--accent, #e86c00); }
  .rh-seg button.is-on { background: var(--brand, #001a8b); color: var(--on-brand, #fff); }
  .rh-seg button.is-on span[aria-hidden] { color: inherit; }
  .rh-seg button:focus-visible { outline: 3px solid var(--focus, #001a8b); outline-offset: 2px; }
  .rh-sort { display: flex; align-items: center; gap: 10px; }
  .rh-sort select { width: auto; min-height: 44px; }

  .rh-status { display: flex; align-items: center; gap: 16px; min-height: 40px; }
  .rh-status p { margin: 0; font-weight: 600; }
  .rh-reset { border: 0; background: none; padding: 8px 4px; color: var(--brand, #001a8b); font: inherit; text-decoration: underline; text-underline-offset: 0.18em; cursor: pointer; }
  .rh-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 16px; }
  .rh-card { display: grid; gap: 10px; padding: 22px 24px; border-radius: var(--radius-m, 16px); background: var(--surface, #fff); border: 1px solid var(--line, #dde4ee); }
  .rh-card__head { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 4px 16px; }
  .rh-card__head p { margin: 0; }
  .rh-card__who { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
  .rh-card__name { font-weight: 700; }
  .rh-card__visited { font-size: 0.8125rem; font-weight: 600; padding: 2px 8px; border-radius: 999px; background: var(--ok-bg, #e5f4ea); color: var(--ok-ink, #1d6b38); }
  .rh-card__meta { font-size: 0.875rem; color: var(--muted, #4f5e72); }
  .rh-card__rating { margin: 0; line-height: 0; }
  .rh-card__text { margin: 0; line-height: 1.55; max-width: 70ch; text-wrap: pretty; }
  .rh-doc { display: grid; grid-template-columns: 48px minmax(0, 1fr) auto; align-items: center; gap: 12px; margin: 6px 0 0; padding-top: 14px; border-top: 1px solid var(--line, #dde4ee); }
  .rh-doc--clinic { display: block; font-size: 0.875rem; color: var(--muted, #4f5e72); }
  .rh-doc__photo { display: grid; place-items: center; width: 48px; height: 48px; border-radius: 50%; overflow: hidden; background: var(--tint, #e8eefa); color: var(--brand, #001a8b); font-weight: 700; text-decoration: none; }
  .rh-doc__photo img { width: 100%; height: 100%; object-fit: cover; object-position: 50% 15%; }
  .rh-doc__who { display: grid; margin: 0; min-width: 0; }
  .rh-doc__who a { font-weight: 600; color: var(--ink, #13233a); text-decoration: none; }
  .rh-doc__who a:hover { color: var(--brand, #001a8b); text-decoration: underline; }
  .rh-doc__who span { font-size: 0.875rem; color: var(--muted, #4f5e72); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .rh-doc__book { display: inline-flex; align-items: center; min-height: 44px; padding: 0 18px; border-radius: var(--radius-s, 10px); background: var(--tint, #e8eefa); color: var(--brand, #001a8b); font-weight: 700; text-decoration: none; white-space: nowrap; transition: background-color 0.15s ease, color 0.15s ease; }
  .rh-doc__book:hover { background: var(--brand, #001a8b); color: var(--on-brand, #fff); }
  .rh-doc__book:focus-visible { outline: 3px solid var(--focus, #001a8b); outline-offset: 2px; }
  .rh-more { justify-self: center; }
  .rh-empty { display: grid; gap: 14px; justify-items: start; padding: 28px; border-radius: var(--radius-l, 20px); background: var(--tint, #e8eefa); }
  .rh-empty p { margin: 0; }

  @media (max-width: 1023px) {
    .rh { grid-template-columns: minmax(0, 1fr); gap: 20px; }
    .rh-summary { position: static; grid-template-columns: auto minmax(0, 1fr); column-gap: 20px; align-items: center; }
    .rh-score, .rh-stars--big, .rh-count { grid-column: 1; }
    .rh-dist { grid-column: 2; grid-row: 1 / span 3; margin: 0; }
    .rh-note { grid-column: 1 / -1; }
    .rh-filters { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
    .rh-field--q { grid-column: 1 / -1; }
  }
  @media (max-width: 600px) {
    .rh-summary { padding: 18px; }
    .rh-score__n { font-size: 2.75rem; }
    .rh-stars--big { --size: 20px; }
    .rh-filters { padding: 16px; }
    .rh-field:nth-child(4) { grid-column: 1 / -1; }
    .rh-seg { display: grid; grid-template-columns: repeat(4, auto); width: 100%; overflow-x: auto; scrollbar-width: none; }
    .rh-seg button { padding: 0 10px; }
    .rh-sort { width: 100%; }
    .rh-sort select { flex: 1; }
    .rh-card { padding: 18px; }
    .rh-doc { grid-template-columns: 44px minmax(0, 1fr); }
    .rh-doc__photo { width: 44px; height: 44px; }
    .rh-doc__book { grid-column: 1 / -1; justify-content: center; }
  }
</style>
