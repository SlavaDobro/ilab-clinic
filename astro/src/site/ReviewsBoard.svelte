<script lang="ts">
  // Reviews from the clinic's site: filters by field and doctor and a masonry of cards.
  import { onMount } from 'svelte';
  export interface BReview {
    id: string; name: string; date: string; dateText: string; rating: number; text: string; lead: string; rest: string;
    doctor: { id: string; name: string; href: string; photo: string | null; initials: string; groups: string[] } | null;
  }
  let { reviews, groups, addHref, pageSize = 16 }: { reviews: BReview[]; groups: { id: string; title: string }[]; addHref: string; pageSize?: number } = $props();

  let group = $state('');
  let doctor = $state('');
  // svelte-ignore state_referenced_locally
  let shown = $state(pageSize);
  let open = $state<Record<string, boolean>>({});

  onMount(() => {
    const p = new URLSearchParams(location.search);
    group = p.get('group') ?? '';
    doctor = p.get('doctor') ?? '';
  });

  const usedGroups = $derived(groups.filter((g) => reviews.some((r) => r.doctor?.groups.includes(g.id))));
  const doctors = $derived.by(() => {
    const m = new Map<string, string>();
    for (const r of reviews) if (r.doctor && (!group || r.doctor.groups.includes(group))) m.set(r.doctor.id, r.doctor.name);
    return [...m].sort((a, b) => a[1].localeCompare(b[1], 'ru'));
  });
  const filtered = $derived(reviews.filter((r) => (!group || r.doctor?.groups.includes(group)) && (!doctor || r.doctor?.id === doctor)));
  const visible = $derived(filtered.slice(0, shown));
  const word = (n: number) => { const m10 = n % 10, m100 = n % 100; return m10 === 1 && m100 !== 11 ? 'отзыв' : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? 'отзыва' : 'отзывов'; };

  function setGroup(v: string) { group = v; if (doctor && !doctors.some(([id]) => id === doctor)) doctor = ''; shown = pageSize; }
  function reset() { group = ''; doctor = ''; shown = pageSize; }
</script>

<div class="rb">
  <div class="rb-bar">
    <label class="rb-sel">
      <span class="c-sr">Направление</span>
      <select value={group} onchange={(e) => setGroup(e.currentTarget.value)}>
        <option value="">Все направления</option>
        {#each usedGroups as g (g.id)}<option value={g.id}>{g.title}</option>{/each}
      </select>
    </label>
    <label class="rb-sel">
      <span class="c-sr">Специалист</span>
      <select bind:value={doctor} onchange={() => (shown = pageSize)}>
        <option value="">Все специалисты</option>
        {#each doctors as [id, name] (id)}<option value={id}>{name}</option>{/each}
      </select>
    </label>
    <a class="c-btn c-btn--primary rb-add" href={addHref}>Оставить отзыв</a>
  </div>

  <p class="c-sr" role="status">{filtered.length} {word(filtered.length)}</p>

  {#if visible.length}
    <ul class="rb-grid">
      {#each visible as r (r.id)}
        <li class="rb-card">
          <span class="c-stars" style={`--v:${r.rating / 5}`} role="img" aria-label={`Оценка ${r.rating} из 5`}></span>
          <div class="rb-who"><p class="rb-name">{r.name}</p><time datetime={r.date}>{r.dateText}</time></div>
          <p class="rb-text" class:rb-text--clip={r.text.length > 200 && !open[r.id]} id={`rb-t-${r.id}`}><b>{r.lead}</b>{#if r.rest}{' '}{r.rest}{/if}</p>
          {#if r.text.length > 200}
            <button type="button" class="rb-more" aria-expanded={!!open[r.id]} aria-controls={`rb-t-${r.id}`} onclick={() => (open[r.id] = !open[r.id])}>{open[r.id] ? 'Свернуть' : 'Читать полностью'}</button>
          {/if}
          <div class="rb-doc">
            {#if r.doctor}
              {#if r.doctor.photo}<img src={r.doctor.photo} width="40" height="40" alt="" loading="lazy" decoding="async" />{:else}<span class="rb-ava" aria-hidden="true">{r.doctor.initials}</span>{/if}
              <p><span>Отзыв о враче:</span><a href={r.doctor.href}>{r.doctor.name}</a></p>
            {:else}
              <span class="rb-ava rb-ava--clinic" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 21V9l8-5 8 5v12M9 21v-6h6v6M12 8v4M10 10h4" /></svg></span>
              <p><span>Отзыв о клинике</span>«ИмиджЛаб»</p>
            {/if}
          </div>
        </li>
      {/each}
    </ul>
    {#if filtered.length > shown}
      <button type="button" class="c-btn c-btn--line rb-next" onclick={() => (shown += pageSize)}>Показать ещё, осталось {filtered.length - shown}</button>
    {/if}
  {:else}
    <div class="rb-empty">
      <p class="rb-empty__t">Таких отзывов пока нет</p>
      <p>Попробуйте другое направление или врача.</p>
      <button type="button" class="c-btn c-btn--soft" onclick={reset}>Сбросить фильтры</button>
    </div>
  {/if}
</div>

<style>
  .rb { display: grid; gap: 20px; }
  .rb-bar { display: grid; grid-template-columns: minmax(0, 260px) minmax(0, 320px) 1fr auto; gap: 12px; align-items: center; }
  .rb-add { grid-column: 4; }
  .rb-sel { position: relative; display: block; }
  .rb-sel select { width: 100%; min-height: 48px; padding: 0 40px 0 16px; border: 0; border-radius: var(--c-r-field); background: var(--c-surface); box-shadow: var(--c-shadow); font-size: 1rem; appearance: none; -webkit-appearance: none; cursor: pointer; text-overflow: ellipsis; }
  .rb-sel::after { content: ''; position: absolute; right: 16px; top: 50%; width: 8px; height: 8px; border: solid var(--c-ink); border-width: 0 1.6px 1.6px 0; transform: translateY(-70%) rotate(45deg); pointer-events: none; }

  /* Masonry by CSS columns: cards keep their height, each column fills from the top. */
  .rb-grid { list-style: none; margin: 0; padding: 0; columns: 4 250px; column-gap: 16px; }
  .rb-card { break-inside: avoid; display: grid; gap: 12px; margin: 0 0 16px; padding: 20px; border-radius: var(--c-r-card); background: var(--c-surface); box-shadow: var(--c-shadow); }
  .rb-head, .rb-who { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
  .rb-name { margin: 0; font-weight: 600; min-width: 0; overflow-wrap: anywhere; }
  .rb-who time { flex: none; color: var(--c-muted); font-size: 0.875rem; font-variant-numeric: tabular-nums; }
  .rb-text { margin: 0; line-height: 1.55; color: var(--c-ink); }
  .rb-text b { font-weight: 600; }
  .rb-text--clip { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 7; line-clamp: 7; overflow: hidden; }
  .rb-more { justify-self: start; margin-top: -4px; padding: 4px 0; border: 0; background: none; color: var(--c-brand); font-size: 0.9375rem; font-weight: 600; text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }

  .rb-doc { display: grid; grid-template-columns: 40px minmax(0, 1fr); gap: 10px; align-items: center; padding-top: 4px; }
  .rb-doc img, .rb-ava { width: 40px; height: 40px; border-radius: 50%; object-fit: cover; object-position: 50% 20%; }
  .rb-ava { display: grid; place-items: center; background: var(--c-brand-soft); color: var(--c-deep); font-size: 0.8125rem; font-weight: 700; }
  .rb-ava--clinic svg { width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
  .rb-doc p { margin: 0; display: grid; font-size: 0.9375rem; line-height: 1.3; min-width: 0; }
  .rb-doc p span { color: var(--c-muted); font-size: 0.8125rem; }
  .rb-doc a { color: var(--c-ink); font-weight: 600; text-decoration: underline; text-decoration-color: var(--c-line-strong); text-underline-offset: 3px; overflow-wrap: anywhere; }
  @media (hover: hover) and (pointer: fine) { .rb-doc a:hover { color: var(--c-brand); text-decoration-color: currentColor; } }

  .rb-next { justify-self: center; }
  .rb-empty { display: grid; justify-items: start; gap: 8px; padding: 28px; border-radius: var(--c-r-card); background: var(--c-surface); }
  .rb-empty p { margin: 0; color: var(--c-muted); }
  .rb-empty .rb-empty__t { color: var(--c-ink); font-weight: 600; font-size: 1.125rem; }
  .rb-empty .c-btn { margin-top: 6px; }

  @media (max-width: 1100px) {
    .rb-bar { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) auto; }
    .rb-add { grid-column: 3; }
  }
  @media (max-width: 640px) {
    .rb-bar { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 10px; }
    .rb-add { grid-column: 1 / -1; grid-row: auto; width: 100%; }
    .rb-sel select { padding-left: 14px; font-size: 1rem; }
    .rb-card { padding: 18px 16px; }
    .rb-next { width: 100%; }
  }
  @media (max-width: 400px) { .rb-bar { grid-template-columns: minmax(0, 1fr); } }
</style>
