<script lang="ts">
  // Doctors catalogue with filters: name or specialty, adults/children, department group, address, free day.
  // Free days and times are DEMO data; the clinic's backend replaces them with the Infoclinica schedule.
  export interface FinderDoctor {
    id: string; name: string; role: string; href: string; photo: string | null; initials: string;
    groups: string[]; addresses: string[]; kids: boolean; price: number | null; since: number | null;
    day: string; times: string[]; rating: { avg: number; count: number } | null;
  }
  let {
    doctors,
    groups,
    addresses,
    days,
    reviewsUrl = '',
    pageSize = 12,
  }: { doctors: FinderDoctor[]; groups: { id: string; title: string }[]; addresses: { id: string; title: string }[]; days: string[]; reviewsUrl?: string; pageSize?: number } = $props();
  const fmtRating = (n: number) => n.toLocaleString('ru-RU', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const reviewsWord = (n: number) => { const m10 = n % 10, m100 = n % 100; return m10 === 1 && m100 !== 11 ? 'отзыв' : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? 'отзыва' : 'отзывов'; };

  let q = $state('');
  let who = $state<'all' | 'adults' | 'kids'>('all');
  let group = $state('');
  let address = $state('');
  let day = $state('');
  let shown = $state(pageSize);

  // Filters can come from the link, e.g. ?group=stomatologiya or ?q=невролог (used by search hints).
  $effect(() => {
    const p = new URLSearchParams(location.search);
    q = p.get('q') ?? '';
    group = p.get('group') ?? '';
    if (p.get('kids') === '1') who = 'kids';
  });

  const norm = (s: string) => s.toLowerCase().replace(/ё/g, 'е');
  let filtered = $derived.by(() => {
    const words = norm(q).split(/\s+/).filter(Boolean);
    return doctors.filter((d) => {
      if (who === 'kids' && !d.kids) return false;
      if (who === 'adults' && d.kids && !d.groups.some((g) => g !== 'detyam')) return false;
      if (group && !d.groups.includes(group)) return false;
      if (address && !d.addresses.includes(address)) return false;
      if (day && d.day !== day) return false;
      if (words.length) {
        const hay = norm(d.name + ' ' + d.role);
        if (!words.every((w) => hay.includes(w.length > 4 ? w.slice(0, -1) : w))) return false;
      }
      return true;
    });
  });
  let visible = $derived(filtered.slice(0, shown));
  let active = $derived(!!(q || who !== 'all' || group || address || day));

  const rub = (n: number) => new Intl.NumberFormat('ru-RU').format(n) + ' ₽';
  const years = (since: number) => {
    const n = new Date().getFullYear() - since;
    const m10 = n % 10, m100 = n % 100;
    const w = m10 === 1 && m100 !== 11 ? 'год' : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? 'года' : 'лет';
    return `${n} ${w}`;
  };
  const plural = (n: number) => {
    const m10 = n % 10, m100 = n % 100;
    return m10 === 1 && m100 !== 11 ? 'врач' : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? 'врача' : 'врачей';
  };
  function reset() { q = ''; who = 'all'; group = ''; address = ''; day = ''; shown = pageSize; }
</script>

<div class="df">
  <div class="df-filters" role="search" aria-label="Подбор врача">
    <div class="df-row df-row--top">
      <label class="df-field df-field--q">
        <span class="df-label">Фамилия или специальность</span>
        <input type="search" bind:value={q} oninput={() => (shown = pageSize)} placeholder="Например, невролог" autocomplete="off" />
      </label>
      <label class="df-field">
        <span class="df-label">Направление</span>
        <select bind:value={group} onchange={() => (shown = pageSize)}>
          <option value="">Любое</option>
          {#each groups as g}<option value={g.id}>{g.title}</option>{/each}
        </select>
      </label>
      {#if addresses.length > 1}
        <label class="df-field">
          <span class="df-label">Адрес</span>
          <select bind:value={address} onchange={() => (shown = pageSize)}>
            <option value="">Любой</option>
            {#each addresses as a}<option value={a.id}>{a.title}</option>{/each}
          </select>
        </label>
      {/if}
    </div>
    <div class="df-row">
      <div class="df-seg" role="radiogroup" aria-label="Кому нужен врач">
        {#each [['all', 'Всем'], ['adults', 'Взрослым'], ['kids', 'Детям']] as [v, l]}
          <button type="button" role="radio" aria-checked={who === v} class:is-on={who === v} onclick={() => { who = v as typeof who; shown = pageSize; }}>{l}</button>
        {/each}
      </div>
      <div class="df-days" role="radiogroup" aria-label="Свободное время">
        <span class="df-label df-label--inline">Свободное время:</span>
        <button type="button" role="radio" aria-checked={day === ''} class:is-on={day === ''} onclick={() => (day = '')}>Любой день</button>
        {#each days as d}
          <button type="button" role="radio" aria-checked={day === d} class:is-on={day === d} onclick={() => { day = d; shown = pageSize; }}>{d}</button>
        {/each}
      </div>
    </div>
  </div>

  <div class="df-summary">
    <p role="status" aria-live="polite">{filtered.length === 0 ? 'Врачей не найдено' : `Найдено: ${filtered.length} ${plural(filtered.length)}`}</p>
    {#if active}<button type="button" class="df-reset" onclick={reset}>Сбросить фильтры</button>{/if}
  </div>

  {#if filtered.length === 0}
    <div class="df-empty">
      <p>По этим условиям врачей нет. Попробуйте другой день или адрес, или позвоните: администратор подберёт врача.</p>
      <div class="df-empty__actions">
        <button type="button" class="btn btn--ghost" onclick={reset}>Сбросить фильтры</button>
        <a class="btn btn--primary" href="tel:+78314205555">+7 (831) 420-55-55</a>
      </div>
    </div>
  {:else}
    <ul class="df-grid">
      {#each visible as d (d.id)}
        <li class="df-card">
          <a class="df-photo" href={d.href} tabindex="-1" aria-hidden="true">
            {#if d.photo}<img src={d.photo} alt="" loading="lazy" width="360" height="450" />{:else}<span>{d.initials}</span>{/if}
          </a>
          <div class="df-body">
            <h3 class="df-name"><a href={d.href}>{d.name}</a></h3>
            <p class="df-role">{d.role}</p>
            {#if d.rating}
              <a class="df-rating" href={`${reviewsUrl}?doctor=${d.id}`}>
                <span class="df-rating__star" aria-hidden="true">★</span>
                <span class="df-rating__n">{fmtRating(d.rating.avg)}</span>
                <span class="df-rating__c">{d.rating.count} {reviewsWord(d.rating.count)}</span>
                <span class="sr">, рейтинг {fmtRating(d.rating.avg)} из 5</span>
              </a>
            {/if}
            <dl class="df-facts">
              {#if d.since}<div><dt>Опыт</dt><dd>{years(d.since)}</dd></div>{/if}
              {#if d.price}<div><dt>Приём</dt><dd>{rub(d.price)}</dd></div>{/if}
            </dl>
            <div class="df-slots">
              <span class="df-slots__day">{d.day}</span>
              {#each d.times as t}<a class="df-time" href={`${d.href}#booking`} aria-label={`${d.day}, ${t}: записаться`}>{t}</a>{/each}
            </div>
          </div>
          <a class="btn btn--primary df-book" href={`${d.href}#booking`}>Записаться</a>
        </li>
      {/each}
    </ul>
    {#if filtered.length > shown}
      <button type="button" class="btn btn--ghost df-more" onclick={() => (shown += pageSize)}>
        Показать ещё {Math.min(pageSize, filtered.length - shown)} из {filtered.length - shown}
      </button>
    {/if}
  {/if}
</div>

<style>
  .df { display: grid; grid-template-columns: minmax(0, 1fr); gap: 20px; }
  .df-field select { min-width: 0; text-overflow: ellipsis; }
  .df-filters { grid-template-columns: minmax(0, 1fr); }
  .df-row > * { min-width: 0; }
  .df-filters { display: grid; gap: 16px; padding: 20px; border-radius: var(--radius-l, 20px); background: var(--surface, #fff); border: 1px solid var(--line, #dde4ee); }
  .df-row { display: flex; flex-wrap: wrap; gap: 12px 24px; align-items: end; }
  .df-row--top { display: grid; grid-template-columns: minmax(0, 1.4fr) repeat(auto-fit, minmax(180px, 1fr)); }
  .df-field { display: grid; gap: 6px; min-width: 0; }
  .df-label { font-size: 0.875rem; font-weight: 600; color: var(--ink, #13233a); }
  .df-label--inline { align-self: center; margin-right: 4px; }
  .df-field input, .df-field select {
    width: 100%; min-height: 48px; padding: 0 14px; font: inherit; font-size: 1rem; color: var(--ink, #13233a);
    background: var(--bg, #f6f8fb); border: 1px solid var(--line-strong, #b9c5d6); border-radius: var(--radius-s, 10px);
  }
  .df-field select { appearance: none; padding-right: 40px; background-image: linear-gradient(45deg, transparent 50%, currentColor 50%), linear-gradient(135deg, currentColor 50%, transparent 50%); background-position: calc(100% - 20px) 50%, calc(100% - 14px) 50%; background-size: 6px 6px; background-repeat: no-repeat; }
  .df-field input:focus-visible, .df-field select:focus-visible { outline: 3px solid var(--focus, #001a8b); outline-offset: 1px; }
  .df-seg { display: inline-flex; padding: 4px; gap: 4px; border-radius: 999px; background: var(--tint, #e8eefa); }
  .df-seg button, .df-days button {
    min-height: 40px; padding: 0 16px; border: 0; border-radius: 999px; background: transparent; color: var(--ink, #13233a); font: inherit; font-weight: 500; cursor: pointer;
    transition: background-color 0.15s ease, color 0.15s ease;
  }
  .df-days { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
  .df-days button { border: 1px solid var(--line-strong, #b9c5d6); background: var(--surface, #fff); font-variant-numeric: tabular-nums; }
  .df-seg button.is-on, .df-days button.is-on { background: var(--brand, #001a8b); border-color: var(--brand, #001a8b); color: var(--on-brand, #fff); }
  .df-seg button:focus-visible, .df-days button:focus-visible { outline: 3px solid var(--focus, #001a8b); outline-offset: 2px; }
  .df-summary { display: flex; align-items: center; gap: 16px; min-height: 40px; }
  .df-summary p { margin: 0; font-weight: 600; }
  .df-reset { border: 0; background: none; padding: 8px 4px; color: var(--brand, #001a8b); font: inherit; text-decoration: underline; text-underline-offset: 0.18em; cursor: pointer; }
  .df-grid { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 250px), 1fr)); gap: 28px 20px; }
  .df-card { display: grid; grid-template-rows: auto 1fr auto; gap: 14px; }
  .df-photo { display: grid; place-items: center; aspect-ratio: 4 / 5; overflow: hidden; border-radius: var(--radius-m, 16px); background: var(--tint, #e8eefa); color: var(--brand, #001a8b); font-family: var(--font-display, inherit); font-size: 2.5rem; font-weight: 600; text-decoration: none; }
  .df-photo span { opacity: 0.7; }
  .df-photo img { width: 100%; height: 100%; object-fit: cover; object-position: 50% 15%; }
  .df-body { display: grid; gap: 8px; align-content: start; }
  .df-name { margin: 0; font-size: 1.125rem; line-height: 1.25; }
  .df-name a { color: var(--ink, #13233a); text-decoration: none; }
  .df-name a:hover { color: var(--brand, #001a8b); text-decoration: underline; }
  .df-role { margin: 0; font-size: 0.9375rem; line-height: 1.4; color: var(--muted, #4f5e72); }
  .df-rating { display: inline-flex; gap: 6px; justify-self: start; min-height: 32px; align-items: center; color: var(--ink, #13233a); text-decoration: none; font-size: 0.9375rem; }
  .df-rating__star { color: var(--accent, #e86c00); font-size: 1.05rem; line-height: 1; }
  .df-rating__n { font-weight: 700; font-variant-numeric: tabular-nums; }
  .df-rating__c { color: var(--muted, #4f5e72); text-decoration: underline; text-decoration-color: var(--line-strong, #b9c5d6); text-underline-offset: 0.2em; }
  .df-rating:hover .df-rating__c { color: var(--brand, #001a8b); text-decoration-color: currentColor; }
  .df-rating:focus-visible { outline: 3px solid var(--focus, #001a8b); outline-offset: 2px; border-radius: 4px; }
  .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
  .df-facts { display: flex; gap: 20px; margin: 4px 0 0; }
  .df-facts div { display: grid; gap: 0; }
  .df-facts dt { font-size: 0.8125rem; color: var(--muted, #4f5e72); }
  .df-facts dd { margin: 0; font-weight: 700; font-variant-numeric: tabular-nums; }
  .df-slots { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; margin-top: 4px; }
  .df-slots__day { font-size: 0.875rem; font-weight: 600; margin-right: 2px; }
  .df-time { display: inline-flex; align-items: center; min-height: 36px; padding: 0 10px; border-radius: 8px; background: var(--tint, #e8eefa); color: var(--brand, #001a8b); font-weight: 600; font-size: 0.9375rem; text-decoration: none; font-variant-numeric: tabular-nums; }
  .df-time:hover { background: var(--brand, #001a8b); color: var(--on-brand, #fff); }
  .df-book { width: 100%; }
  .df-more { justify-self: center; }
  .df-empty { display: grid; gap: 16px; justify-items: start; padding: 28px; border-radius: var(--radius-l, 20px); background: var(--tint, #e8eefa); }
  .df-empty p { margin: 0; max-width: 56ch; }
  .df-empty__actions { display: flex; flex-wrap: wrap; gap: 10px; }
  @media (max-width: 760px) {
    .df-filters { padding: 16px; }
    .df-row--top { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
    .df-field--q { grid-column: 1 / -1; }
    .df-days { flex: 1 1 100%; flex-wrap: nowrap; overflow-x: auto; margin-inline: -16px; padding-inline: 16px; scrollbar-width: none; }
    .df-days button { flex: none; }
    .df-label--inline { flex: none; }
    .df-grid { grid-template-columns: 1fr 1fr; gap: 24px 12px; }
    .df-time { min-height: 40px; }
    .df-seg { display: grid; grid-template-columns: repeat(3, 1fr); width: 100%; }
    .df-seg button { white-space: nowrap; padding: 0 8px; }
  }
  @media (max-width: 380px) { .df-grid { grid-template-columns: 1fr; } }
</style>
