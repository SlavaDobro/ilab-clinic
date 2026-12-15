<script lang="ts">
  // Reviews board: filters (field, doctor, format) and a masonry of text, audio and video reviews.
  // Reviews are DEMO data for now (src/lib/reviews.ts); audio and video have no files yet, so playing shows a note.
  import { onMount } from 'svelte';
  export interface BReview {
    id: string; name: string; date: string; dateText: string; rating: number; text: string; lead: string; rest: string; source: string;
    kind: 'text' | 'audio' | 'video'; duration: string | null; bars: number[]; video: { title: string; cover: string } | null;
    doctor: { id: string; name: string; href: string; photo: string | null; initials: string; groups: string[] } | null;
  }
  interface Link { name: string; href: string }
  let { reviews, groups, platforms, pageSize = 16 }: { reviews: BReview[]; groups: { id: string; title: string }[]; platforms: Link[]; pageSize?: number } = $props();

  type Kind = 'all' | 'video' | 'audio' | 'text';
  const KINDS: { id: Kind; label: string }[] = [{ id: 'all', label: 'Все' }, { id: 'video', label: 'Видео' }, { id: 'audio', label: 'Аудио' }, { id: 'text', label: 'Текст' }];
  let group = $state('');
  let doctor = $state('');
  let kind = $state<Kind>('all');
  let shown = $state(pageSize);
  let open = $state<Record<string, boolean>>({});
  let notice = $state('');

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
  // The demo texts repeat across doctors; without a chosen doctor each text is shown once.
  const filtered = $derived.by(() => {
    const seen = new Set<string>();
    return reviews.filter((r) =>
      (!group || r.doctor?.groups.includes(group)) && (!doctor || r.doctor?.id === doctor) && (kind === 'all' || r.kind === kind)
      && (!!doctor || r.kind !== 'text' || (!seen.has(r.text) && !!seen.add(r.text))));
  });
  const visible = $derived(filtered.slice(0, shown));
  const word = (n: number) => { const m10 = n % 10, m100 = n % 100; return m10 === 1 && m100 !== 11 ? 'отзыв' : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? 'отзыва' : 'отзывов'; };

  function setGroup(v: string) { group = v; if (doctor && !doctors.some(([id]) => id === doctor)) doctor = ''; shown = pageSize; }
  function reset() { group = ''; doctor = ''; kind = 'all'; shown = pageSize; }
  const LOGO: Record<string, string> = { 'Яндекс Карты': 'yandex', 'ПроДокторов': 'pd', '2ГИС': 'gis', 'Сайт клиники': 'site' };
</script>

<div class="rb">
  <div class="rb-bar">
    <label class="rb-sel">
      <span class="c-sr">Направление</span>
      <select value={group} onchange={(e) => setGroup(e.currentTarget.value)}>
        <option value="">Направление</option>
        {#each usedGroups as g (g.id)}<option value={g.id}>{g.title}</option>{/each}
      </select>
    </label>
    <label class="rb-sel">
      <span class="c-sr">Специалист</span>
      <select bind:value={doctor} onchange={() => (shown = pageSize)}>
        <option value="">Специалист</option>
        {#each doctors as [id, name] (id)}<option value={id}>{name}</option>{/each}
      </select>
    </label>
    <div class="rb-seg" role="group" aria-label="Формат отзыва">
      {#each KINDS as k (k.id)}
        <button type="button" aria-pressed={kind === k.id} onclick={() => { kind = k.id; shown = pageSize; }}>{k.label}</button>
      {/each}
    </div>
    <button type="button" class="c-btn c-btn--primary rb-add" popovertarget="rb-add">Оставить отзыв</button>
    <div id="rb-add" class="rb-pop" popover role="dialog" aria-labelledby="rb-add-t">
      <p id="rb-add-t" class="rb-pop__t">Где оставить отзыв</p>
      <p class="rb-pop__p">Отзыв откроется на сайте площадки, понадобится вход в её аккаунт.</p>
      <ul>
        {#each platforms as p (p.href)}<li><a href={p.href} target="_blank" rel="noopener">{p.name}</a></li>{/each}
      </ul>
      <button type="button" class="c-btn c-btn--soft" popovertarget="rb-add" popovertargetaction="hide">Закрыть</button>
    </div>
  </div>

  <p class="c-sr" role="status">{filtered.length} {word(filtered.length)}</p>

  {#if visible.length}
    <ul class="rb-grid">
      {#each visible as r (r.id)}
        <li class="rb-card" class:rb-card--video={r.kind === 'video'}>
          {#if r.kind === 'video' && r.video}
            <h3 class="rb-vtitle">{r.video.title}</h3>
            <button type="button" class="rb-vid" aria-label={`Смотреть: ${r.video.title.toLowerCase()}, ${r.duration}`} onclick={() => (notice = notice === r.id ? '' : r.id)}>
              <svg class="rb-ring" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="48" /></svg>
              <img src={r.video.cover} width="160" height="160" alt="" loading="lazy" decoding="async" />
              <span class="rb-play rb-play--big" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z" /></svg></span>
              <span class="rb-dur" aria-hidden="true">{r.duration}</span>
            </button>
          {:else}
            <div class="rb-head">
              {#if r.kind === 'audio'}
                <p class="rb-name">{r.name}</p>
                <span class="c-stars" style={`--v:${r.rating / 5}`} role="img" aria-label={`Оценка ${r.rating} из 5`}></span>
              {:else}
                <span class="c-stars" style={`--v:${r.rating / 5}`} role="img" aria-label={`Оценка ${r.rating} из 5`}></span>
                <span class={`rb-src rb-src--${LOGO[r.source] ?? 'site'}`}>{r.source}</span>
              {/if}
            </div>
            {#if r.kind === 'audio'}
              <div class="rb-audio">
                <button type="button" class="rb-play" aria-label={`Слушать аудиоотзыв, ${r.duration}`} onclick={() => (notice = notice === r.id ? '' : r.id)}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" /></svg>
                </button>
                <span class="rb-wave" aria-hidden="true">{#each r.bars as b, i (i)}<i style={`--h:${b}`}></i>{/each}</span>
                <span class="rb-time">{r.duration}</span>
              </div>
            {:else}
              <div class="rb-who"><p class="rb-name">{r.name}</p><time datetime={r.date}>{r.dateText}</time></div>
              <p class="rb-text" class:rb-text--clip={r.text.length > 200 && !open[r.id]} id={`rb-t-${r.id}`}><b>{r.lead}</b>{#if r.rest}{' '}{r.rest}{/if}</p>
              {#if r.text.length > 200}
                <button type="button" class="rb-more" aria-expanded={!!open[r.id]} aria-controls={`rb-t-${r.id}`} onclick={() => (open[r.id] = !open[r.id])}>{open[r.id] ? 'Свернуть' : 'Читать подробнее'}</button>
              {/if}
            {/if}
          {/if}
          {#if notice === r.id}
            <p class="rb-note">Это демо-отзыв: запись появится, когда клиника передаст файлы.</p>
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
      <p>Попробуйте другое направление, врача или формат.</p>
      <button type="button" class="c-btn c-btn--soft" onclick={reset}>Сбросить фильтры</button>
    </div>
  {/if}
</div>

<style>
  .rb { display: grid; gap: 20px; }
  .rb-bar { display: grid; grid-template-columns: minmax(0, 220px) minmax(0, 220px) auto 1fr auto; gap: 12px; align-items: center; }
  .rb-sel { position: relative; display: block; }
  .rb-sel select { width: 100%; min-height: 48px; padding: 0 40px 0 16px; border: 0; border-radius: var(--c-r-field); background: var(--c-surface); box-shadow: var(--c-shadow); font-size: 1rem; appearance: none; -webkit-appearance: none; cursor: pointer; text-overflow: ellipsis; }
  .rb-sel::after { content: ''; position: absolute; right: 16px; top: 50%; width: 8px; height: 8px; border: solid var(--c-ink); border-width: 0 1.6px 1.6px 0; transform: translateY(-70%) rotate(45deg); pointer-events: none; }
  .rb-seg { display: flex; gap: 4px; padding: 4px; border-radius: 14px; background: var(--c-surface); box-shadow: var(--c-shadow); }
  .rb-seg button { min-height: 40px; padding: 0 18px; border: 0; border-radius: 10px; background: none; color: var(--c-muted); font-size: 0.9375rem; cursor: pointer; transition: background-color 0.15s ease-out, color 0.15s ease-out; }
  .rb-seg button[aria-pressed='true'] { background: var(--c-bg); color: var(--c-ink); font-weight: 600; }
  @media (hover: hover) and (pointer: fine) { .rb-seg button:not([aria-pressed='true']):hover { color: var(--c-ink); } }
  .rb-add { grid-column: 5; }

  .rb-pop { width: min(360px, calc(100vw - 32px)); padding: 20px; border: 0; border-radius: var(--c-r-card); background: var(--c-surface); color: var(--c-ink); box-shadow: var(--c-shadow-pop); }
  .rb-pop::backdrop { background: rgba(13, 19, 51, 0.32); }
  .rb-pop__t { margin: 0; font-size: 1.125rem; font-weight: 600; }
  .rb-pop__p { margin: 6px 0 14px; color: var(--c-muted); font-size: 0.9375rem; }
  .rb-pop ul { list-style: none; margin: 0 0 14px; padding: 0; display: grid; gap: 8px; }
  .rb-pop a { display: flex; align-items: center; min-height: 48px; padding: 0 16px; border-radius: var(--c-r-s); background: var(--c-bg); color: var(--c-ink); font-weight: 600; text-decoration: none; }
  @media (hover: hover) and (pointer: fine) { .rb-pop a:hover { background: var(--c-brand-soft); color: var(--c-brand); } }
  .rb-pop > .c-btn { width: 100%; }

  /* Masonry by CSS columns: cards keep their height, each column fills from the top. */
  .rb-grid { list-style: none; margin: 0; padding: 0; columns: 4 250px; column-gap: 16px; }
  .rb-card { break-inside: avoid; display: grid; gap: 12px; margin: 0 0 16px; padding: 20px; border-radius: var(--c-r-card); background: var(--c-surface); box-shadow: var(--c-shadow); }
  .rb-head, .rb-who { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
  .rb-name { margin: 0; font-weight: 600; min-width: 0; overflow-wrap: anywhere; }
  .rb-who time { flex: none; color: var(--c-muted); font-size: 0.875rem; font-variant-numeric: tabular-nums; }
  .rb-src { flex: none; font-size: 0.9375rem; font-weight: 700; letter-spacing: -0.01em; }
  .rb-src--yandex { color: #d41200; }
  .rb-src--pd { color: #1a5dd0; }
  .rb-src--gis { color: #0f7a14; }
  .rb-src--site { color: var(--c-muted); font-weight: 600; font-size: 0.875rem; }
  .rb-text { margin: 0; line-height: 1.55; color: var(--c-ink); }
  .rb-text b { font-weight: 600; }
  .rb-text--clip { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 7; line-clamp: 7; overflow: hidden; }
  .rb-more { justify-self: start; margin-top: -4px; padding: 4px 0; border: 0; background: none; color: var(--c-brand); font-size: 0.9375rem; font-weight: 600; text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }

  .rb-audio { display: grid; grid-template-columns: 44px minmax(0, 1fr) auto; align-items: center; gap: 12px; }
  .rb-play { display: grid; place-items: center; width: 44px; height: 44px; padding: 0; border: 0; border-radius: 50%; background: var(--c-brand-soft); color: var(--c-brand); cursor: pointer; transition: background-color 0.15s ease-out, transform 0.15s ease-out; }
  .rb-play svg { width: 20px; height: 20px; margin-left: 2px; fill: currentColor; }
  .rb-play:active { transform: scale(0.96); }
  @media (hover: hover) and (pointer: fine) { .rb-play:hover { background: var(--c-brand-soft-2); } }
  .rb-wave { display: flex; align-items: center; gap: 2px; height: 32px; min-width: 0; overflow: hidden; }
  .rb-wave i { flex: 1 0 2px; max-width: 3px; height: calc(var(--h) * 100%); border-radius: 2px; background: var(--c-brand); opacity: 0.85; }
  .rb-time { color: var(--c-muted); font-size: 0.875rem; font-variant-numeric: tabular-nums; }

  .rb-vtitle { margin: 0; font-size: 1.1875rem; line-height: 1.3; letter-spacing: -0.01em; text-wrap: balance; }
  /* Video covers wear the same blue ring as the stories on the home page: a video review reads as a story to watch. */
  .rb-vid { position: relative; justify-self: center; width: 172px; height: 172px; margin: 6px 0 10px; padding: 8px; border: 0; border-radius: 50%; background: none; cursor: pointer; transition: transform 0.15s ease-out; }
  .rb-vid:active { transform: scale(0.98); }
  .rb-ring { position: absolute; inset: 0; width: 100%; height: 100%; transform: rotate(-86deg); }
  .rb-ring circle { fill: none; stroke: var(--c-brand); stroke-width: 3; stroke-linecap: round; }
  .rb-dur { position: absolute; left: 50%; bottom: -8px; translate: -50% 0; padding: 3px 10px; border-radius: 999px; background: var(--c-brand); color: #fff; font-size: 0.8125rem; font-weight: 600; font-variant-numeric: tabular-nums; box-shadow: 0 0 0 3px var(--c-surface); }
  .rb-vid img { width: 100%; height: 100%; border-radius: 50%; object-fit: cover; outline: 1px solid rgba(0, 0, 0, 0.1); outline-offset: -1px; }
  .rb-play--big { position: absolute; left: 50%; top: 50%; width: 48px; height: 48px; translate: -50% -50%; background: rgba(255, 255, 255, 0.92); box-shadow: 0 6px 20px -6px rgba(13, 19, 51, 0.45); transition: transform 0.15s ease-out; }
  @media (hover: hover) and (pointer: fine) { .rb-vid:hover .rb-play--big { background: #fff; } }

  .rb-note { margin: 0; padding: 10px 12px; border-radius: var(--c-r-s); background: var(--c-accent-soft); color: var(--c-accent-ink); font-size: 0.875rem; line-height: 1.4; }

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
    .rb-seg { grid-column: 1 / 3; justify-self: start; }
    .rb-add { grid-column: 3; grid-row: 1; }
  }
  @media (max-width: 640px) {
    .rb-bar { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 10px; }
    .rb-seg { grid-column: 1 / -1; justify-self: stretch; }
    .rb-seg button { flex: 1; padding: 0 8px; }
    .rb-add { grid-column: 1 / -1; grid-row: auto; width: 100%; }
    .rb-sel select { padding-left: 14px; font-size: 1rem; }
    .rb-card { padding: 18px 16px; }
    .rb-next { width: 100%; }
  }
  @media (max-width: 400px) { .rb-bar { grid-template-columns: minmax(0, 1fr); } }
  @media (prefers-reduced-motion: reduce) { .rb-seg button, .rb-play, .rb-play--big, .rb-vid { transition: none; } }
</style>
