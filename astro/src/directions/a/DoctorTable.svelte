<script lang="ts">
  // Doctors as a protocol table: one row per doctor. Filters live in a side "parameters" panel,
  // which becomes a bottom sheet on phones and tablets. Logic follows components/DoctorFinder.svelte.
  // Free days and times are DEMO data; the clinic's backend replaces them with the Infoclinica schedule.
  import { onMount } from 'svelte';
  export interface TableDoctor {
    id: string; name: string; role: string; href: string; photo: string | null; initials: string;
    groups: string[]; addresses: string[]; kids: boolean; price: number | null; since: number | null;
    day: string; times: string[]; rating: { avg: number; count: number } | null; hasPhoto: boolean;
  }
  let {
    doctors,
    groups,
    addresses,
    days,
    reviewsUrl = '',
    pageSize = 20,
  }: { doctors: TableDoctor[]; groups: { id: string; title: string; count: number }[]; addresses: { id: string; title: string; count: number }[]; days: string[]; reviewsUrl?: string; pageSize?: number } = $props();

  const uid = Math.random().toString(36).slice(2, 8);
  let q = $state('');
  let who = $state<'all' | 'adults' | 'kids'>('all');
  let group = $state('');
  let address = $state('');
  let day = $state('');
  let sort = $state<'default' | 'soon' | 'price' | 'exp' | 'rating'>('default');
  let shown = $state(pageSize);

  // Filters can come from the link, e.g. ?group=stomatologiya or ?q=невролог (used by search hints).
  onMount(() => {
    const p = new URLSearchParams(location.search);
    q = p.get('q') ?? '';
    group = p.get('group') ?? '';
    if (p.get('kids') === '1') who = 'kids';
    const mq = matchMedia('(max-width: 1099px)');
    isSheet = mq.matches;
    const on = (e: MediaQueryListEvent) => { isSheet = e.matches; if (!e.matches) close(false); };
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  });

  const norm = (s: string) => s.toLowerCase().replace(/ё/g, 'е');
  const minutes = (t: string) => +t.slice(0, 2) * 60 + +t.slice(3, 5);
  let filtered = $derived.by(() => {
    const words = norm(q).split(/\s+/).filter(Boolean);
    const list = doctors.filter((d) => {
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
    if (sort === 'soon') return list.toSorted((a, b) => days.indexOf(a.day) - days.indexOf(b.day) || minutes(a.times[0]) - minutes(b.times[0]));
    if (sort === 'price') return list.toSorted((a, b) => (a.price ?? 1e9) - (b.price ?? 1e9));
    if (sort === 'exp') return list.toSorted((a, b) => (a.since ?? 3000) - (b.since ?? 3000));
    if (sort === 'rating') return list.toSorted((a, b) => (b.rating?.avg ?? 0) - (a.rating?.avg ?? 0) || (b.rating?.count ?? 0) - (a.rating?.count ?? 0));
    return list;
  });
  let visible = $derived(filtered.slice(0, shown));
  let activeCount = $derived([q, who !== 'all', group, address, day].filter(Boolean).length);

  const fmtRating = (n: number) => n.toLocaleString('ru-RU', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const plural = (n: number, one: string, few: string, many: string) => { const m10 = n % 10, m100 = n % 100; return m10 === 1 && m100 !== 11 ? one : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? few : many; };
  const rub = (n: number) => new Intl.NumberFormat('ru-RU').format(n) + ' ₽';
  const year = new Date().getFullYear();
  const exp = (since: number) => { const n = year - since; return `${n} ${plural(n, 'год', 'года', 'лет')}`; };
  function reset() { q = ''; who = 'all'; group = ''; address = ''; day = ''; shown = pageSize; }
  const again = () => (shown = pageSize);

  // Bottom sheet on narrow screens.
  let isSheet = $state(false);
  let open = $state(false);
  let panel: HTMLElement;
  let opener: HTMLButtonElement;
  let closeBtn: HTMLButtonElement;
  function show() {
    open = true;
    document.documentElement.classList.add('a-lock');
    requestAnimationFrame(() => closeBtn?.focus());
  }
  function close(focusBack = true) {
    if (!open) return;
    open = false;
    document.documentElement.classList.remove('a-lock');
    if (focusBack) opener?.focus();
  }
  function onPanelKey(e: KeyboardEvent) {
    if (!isSheet || !open) return;
    if (e.key === 'Escape') { e.preventDefault(); close(); return; }
    if (e.key !== 'Tab') return;
    const f = [...panel.querySelectorAll<HTMLElement>('button, input, select, a[href]')].filter((el) => !el.hasAttribute('disabled') && el.offsetParent !== null);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
</script>

<div class="dt">
  <div class="dt-bar">
    <p class="dt-count" role="status" aria-live="polite">
      {#if filtered.length}<b>{filtered.length}</b> {plural(filtered.length, 'врач', 'врача', 'врачей')}{:else}Врачей не найдено{/if}
    </p>
    <button type="button" class="a-btn a-btn--line dt-open" bind:this={opener} aria-expanded={open} aria-controls="dt-panel-{uid}" onclick={show}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h4M12 17h8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" /><circle cx="16" cy="7" r="2" fill="none" stroke="currentColor" stroke-width="1.8" /><circle cx="10" cy="17" r="2" fill="none" stroke="currentColor" stroke-width="1.8" /></svg>
      Параметры{#if activeCount}<span class="dt-open__n">{activeCount}</span>{/if}
    </button>
    <label class="dt-sort">
      <span class="a-label">Порядок</span>
      <select class="a-select" bind:value={sort}>
        <option value="default">Сначала с фото</option>
        <option value="soon">Ближайшее время</option>
        <option value="price">Дешевле приём</option>
        <option value="exp">Больше опыт</option>
        <option value="rating">Выше рейтинг</option>
      </select>
    </label>
  </div>

  {#if isSheet && open}<div class="dt-backdrop" aria-hidden="true" onclick={() => close()}></div>{/if}
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
  <aside
    class="dt-panel"
    class:is-open={open}
    id="dt-panel-{uid}"
    bind:this={panel}
    role={isSheet ? 'dialog' : undefined}
    aria-modal={isSheet && open ? 'true' : undefined}
    aria-labelledby="dt-panel-title-{uid}"
    onkeydown={onPanelKey}
  >
    <div class="dt-panel__head">
      <h2 class="dt-panel__title" id="dt-panel-title-{uid}">Параметры</h2>
      {#if activeCount}<button type="button" class="dt-link" onclick={() => { reset(); }}>Сбросить</button>{/if}
      <button type="button" class="dt-close" bind:this={closeBtn} aria-label="Закрыть параметры" onclick={() => close()}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" /></svg>
      </button>
    </div>

    <div class="dt-panel__body" role="search" aria-label="Подбор врача">
      <label class="a-field">
        <span class="a-label">Фамилия или специальность</span>
        <input class="a-input" type="search" bind:value={q} oninput={again} placeholder="Например, невролог" autocomplete="off" />
      </label>

      <fieldset class="dt-group">
        <legend class="a-label">Кому нужен врач</legend>
        <div class="dt-seg">
          {#each [['all', 'Всем'], ['adults', 'Взрослым'], ['kids', 'Детям']] as [v, l]}
            <label class:is-on={who === v}><input type="radio" name="dt-who-{uid}" value={v} bind:group={who} onchange={again} />{l}</label>
          {/each}
        </div>
      </fieldset>

      <fieldset class="dt-group">
        <legend class="a-label">Направление</legend>
        <div class="dt-list">
          <label class:is-on={group === ''}><input type="radio" name="dt-group-{uid}" value="" bind:group={group} onchange={again} /><span>Любое</span><span class="dt-list__n">{doctors.length}</span></label>
          {#each groups as g}
            <label class:is-on={group === g.id}><input type="radio" name="dt-group-{uid}" value={g.id} bind:group={group} onchange={again} /><span>{g.title}</span><span class="dt-list__n">{g.count}</span></label>
          {/each}
        </div>
      </fieldset>

      {#if addresses.length > 1}
        <fieldset class="dt-group">
          <legend class="a-label">Адрес</legend>
          <div class="dt-list">
            <label class:is-on={address === ''}><input type="radio" name="dt-addr-{uid}" value="" bind:group={address} onchange={again} /><span>Любой</span></label>
            {#each addresses as a}
              <label class:is-on={address === a.id}><input type="radio" name="dt-addr-{uid}" value={a.id} bind:group={address} onchange={again} /><span>{a.title}</span><span class="dt-list__n">{a.count}</span></label>
            {/each}
          </div>
        </fieldset>
      {/if}

      <fieldset class="dt-group">
        <legend class="a-label">Свободное время</legend>
        <div class="dt-days">
          <label class:is-on={day === ''}><input type="radio" name="dt-day-{uid}" value="" bind:group={day} onchange={again} />Любой день</label>
          {#each days as d}
            <label class:is-on={day === d}><input type="radio" name="dt-day-{uid}" value={d} bind:group={day} onchange={again} />{d}</label>
          {/each}
        </div>
      </fieldset>
      <p class="a-note">Свободное время в макете условное.</p>
    </div>

    <div class="dt-panel__foot">
      <button type="button" class="a-btn a-btn--rec a-btn--wide" onclick={() => close()}>
        {filtered.length ? `Показать ${filtered.length} ${plural(filtered.length, 'врача', 'врачей', 'врачей')}` : 'Врачей не найдено'}
      </button>
    </div>
  </aside>

  <div class="dt-main">
    {#if filtered.length === 0}
      <div class="dt-empty a-panel">
        <p>По этим параметрам врачей нет. Попробуйте другой день или адрес, или позвоните: администратор подберёт врача.</p>
        <div class="dt-empty__actions">
          <button type="button" class="a-btn a-btn--line" onclick={reset}>Сбросить параметры</button>
          <a class="a-btn a-btn--rec" href="tel:+78314205555">+7 (831) 420-55-55</a>
        </div>
      </div>
    {:else}
      <div class="dt-head" aria-hidden="true">
        <span></span><span>Врач</span><span>Опыт</span><span>Приём</span><span>Рейтинг</span><span>Ближайшее время</span><span></span>
      </div>
      <ul class="dt-rows" aria-label="Список врачей">
        {#each visible as d (d.id)}
          <li class="dt-row">
            <a class="dt-photo" href={d.href} tabindex="-1" aria-hidden="true">
              {#if d.photo}<img src={d.photo} alt="" loading="lazy" width="112" height="112" />{:else}<span>{d.initials}</span>{/if}
            </a>
            <div class="dt-who">
              <h3 class="dt-name"><a href={d.href}>{d.name}</a></h3>
              <p class="dt-role">{d.role}</p>
            </div>
            <p class="dt-cell"><span class="dt-cap">Опыт</span><span class="dt-val">{d.since ? exp(d.since) : '—'}</span></p>
            <p class="dt-cell"><span class="dt-cap">Приём</span><span class="dt-val">{d.price ? rub(d.price) : '—'}</span></p>
            <p class="dt-cell dt-rating">
              <span class="dt-cap">Рейтинг</span>
              {#if d.rating}
                <a href={`${reviewsUrl}?doctor=${d.id}`}>
                  <span class="dt-val"><span class="dt-star" aria-hidden="true">★</span>{fmtRating(d.rating.avg)}</span>
                  <span class="dt-rev">{d.rating.count} {plural(d.rating.count, 'отзыв', 'отзыва', 'отзывов')}</span>
                  <span class="a-sr">, рейтинг {fmtRating(d.rating.avg)} из 5</span>
                </a>
              {:else}<span class="dt-none">Нет отзывов</span>{/if}
            </p>
            <div class="dt-slots" role="group" aria-label={`${d.name}: свободное время, ${d.day.toLowerCase()}`}>
              <span class="dt-day">{d.day}</span>
              <span class="dt-times">{#each d.times.slice(0, 3) as t}<a class="a-time" href={`${d.href}#booking`} aria-label={`${d.day}, ${t}: записаться`}>{t}</a>{/each}</span>
            </div>
            <a class="a-btn a-btn--rec dt-book" href={`${d.href}#booking`}>Записаться<span class="a-sr"> к врачу {d.name}</span></a>
          </li>
        {/each}
      </ul>
      {#if filtered.length > shown}
        <button type="button" class="a-btn a-btn--line dt-more" onclick={() => (shown += pageSize)}>
          Показать ещё {Math.min(pageSize, filtered.length - shown)} из {filtered.length - shown}
        </button>
      {/if}
    {/if}
  </div>
</div>

<style>
  .dt { display: grid; grid-template-columns: 272px minmax(0, 1fr); grid-template-areas: 'panel bar' 'panel main'; gap: 0 32px; align-items: start; }
  .dt-bar { grid-area: bar; display: flex; align-items: center; gap: 16px; padding-bottom: 14px; border-bottom: 1px solid var(--a-line-2); }
  .dt-count { flex: 1; color: var(--a-ink-2); }
  .dt-count b { font: 500 1.375rem/1 var(--a-display); color: var(--a-ink); margin-right: 4px; }
  .dt-open { display: none; }
  .dt-open__n { display: inline-grid; place-items: center; min-width: 22px; height: 22px; padding: 0 6px; border-radius: var(--a-r1); background: var(--a-signal); color: var(--a-on-signal); font-size: 0.8125rem; }
  .dt-sort { display: flex; align-items: center; gap: 10px; }
  .dt-sort .a-select { width: auto; min-width: 200px; }

  .dt-panel { grid-area: panel; position: sticky; top: calc(var(--a-header-h) + 16px); max-height: calc(100vh - var(--a-header-h) - 32px); display: grid; grid-template-rows: auto minmax(0, 1fr) auto; background: var(--a-panel); border: 1px solid var(--a-line); border-radius: var(--a-r2); }
  .dt-panel__head { display: flex; align-items: center; gap: 12px; padding: 14px 16px; border-bottom: 1px solid var(--a-line); }
  .dt-panel__title { flex: 1; font: 500 1rem/1.2 var(--a-display); }
  .dt-link { min-height: 32px; padding: 0 4px; border: 0; background: none; color: var(--a-blue-ink); text-decoration: underline; text-underline-offset: 0.2em; cursor: pointer; }
  .dt-close { display: none; place-items: center; width: 44px; height: 44px; margin: -6px -8px -6px 0; border: 0; background: none; color: var(--a-ink); cursor: pointer; border-radius: var(--a-r2); }
  .dt-close svg { width: 22px; height: 22px; }
  .dt-panel__body { display: grid; align-content: start; gap: 20px; padding: 16px; overflow: auto; overscroll-behavior: contain; scrollbar-width: thin; scrollbar-color: var(--a-line-2) transparent; }
  .dt-panel__foot { display: none; }
  .dt-group { display: grid; gap: 8px; margin: 0; padding: 0; border: 0; min-width: 0; }
  .dt-group legend { padding: 0; margin-bottom: 8px; }
  .dt-group input { position: absolute; opacity: 0; width: 1px; height: 1px; }
  .dt-seg { display: grid; grid-template-columns: repeat(3, 1fr); border: 1px solid var(--a-ctl); border-radius: var(--a-r2); overflow: hidden; }
  .dt-seg label { display: grid; place-items: center; min-height: 40px; font-size: 0.875rem; font-weight: 500; color: var(--a-ink-2); cursor: pointer; transition: background-color 0.15s var(--a-ease), color 0.15s var(--a-ease); }
  .dt-seg label + label { border-left: 1px solid var(--a-ctl); }
  .dt-seg label:hover { color: var(--a-ink); background: var(--a-panel-2); }
  .dt-seg label.is-on { background: var(--a-ink); color: var(--a-bg); }
  .dt-list { display: grid; }
  .dt-list label { position: relative; display: grid; grid-template-columns: 12px minmax(0, 1fr) auto; align-items: center; gap: 10px; min-height: 36px; padding: 4px 8px; margin-inline: -8px; border-radius: var(--a-r1); font-size: 0.9375rem; color: var(--a-ink-2); cursor: pointer; }
  .dt-list label::before { content: ''; width: 10px; height: 10px; border: 1px solid var(--a-ctl); border-radius: 1px; transition: background-color 0.15s var(--a-ease), border-color 0.15s var(--a-ease); }
  .dt-list label:hover { background: var(--a-panel-2); color: var(--a-ink); }
  .dt-list label.is-on { color: var(--a-ink); }
  .dt-list label.is-on::before { background: var(--a-signal); border-color: var(--a-signal); }
  .dt-list__n { font-size: 0.8125rem; color: var(--a-muted); }
  .dt-days { display: flex; flex-wrap: wrap; gap: 6px; }
  .dt-days label { display: inline-flex; align-items: center; min-height: 36px; padding: 0 12px; border: 1px solid var(--a-ctl); border-radius: var(--a-r1); font-size: 0.875rem; color: var(--a-ink-2); cursor: pointer; transition: border-color 0.15s var(--a-ease), color 0.15s var(--a-ease), background-color 0.15s var(--a-ease); }
  .dt-days label:hover { border-color: var(--a-blue-ink); color: var(--a-ink); }
  .dt-days label.is-on { border-color: var(--a-signal); color: var(--a-ink); background: rgba(232, 108, 0, 0.14); }
  .dt-seg label:has(input:focus-visible), .dt-list label:has(input:focus-visible), .dt-days label:has(input:focus-visible) { outline: 2px solid var(--a-focus); outline-offset: 1px; }

  .dt-main { grid-area: main; min-width: 0; }
  .dt-head, .dt-row { display: grid; grid-template-columns: 48px minmax(0, 1.35fr) 72px 92px 96px minmax(176px, 1fr) auto; gap: 14px; align-items: center; }
  .dt-head { padding: 10px 0; font-size: 0.8125rem; color: var(--a-muted); border-bottom: 1px solid var(--a-line); }
  .dt-row { position: relative; padding: 12px 0; border-bottom: 1px solid var(--a-line); }
  .dt-row::before { content: ''; position: absolute; left: -12px; top: 12px; bottom: 12px; width: 2px; background: var(--a-signal); opacity: 0; transition: opacity 0.15s var(--a-ease); }
  .dt-row:hover::before, .dt-row:focus-within::before { opacity: 1; }
  .dt-photo { display: grid; place-items: center; width: 48px; height: 48px; border-radius: var(--a-r2); overflow: hidden; background: var(--a-panel-2); color: var(--a-blue-ink); font: 500 0.875rem/1 var(--a-display); text-decoration: none; }
  .dt-photo img { width: 100%; height: 100%; object-fit: cover; object-position: 50% 15%; }
  .dt-who { min-width: 0; }
  .dt-name { font-size: 1rem; font-weight: 600; line-height: 1.3; }
  .dt-name a { color: var(--a-ink); text-decoration: none; }
  .dt-name a:hover { text-decoration: underline; }
  .dt-role { font-size: 0.875rem; line-height: 1.35; color: var(--a-muted); display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .dt-cell { display: grid; gap: 1px; }
  .dt-cap { display: none; font-size: 0.75rem; color: var(--a-muted); }
  .dt-val { font-weight: 600; white-space: nowrap; }
  .dt-rating a { display: grid; gap: 1px; color: var(--a-ink); text-decoration: none; }
  .dt-star { color: var(--a-signal); margin-right: 4px; }
  .dt-rev { font-size: 0.8125rem; color: var(--a-muted); text-decoration: underline; text-decoration-color: var(--a-line-2); text-underline-offset: 0.2em; }
  .dt-rating a:hover .dt-rev { color: var(--a-ink); }
  .dt-none { font-size: 0.8125rem; color: var(--a-muted); }
  .dt-slots { display: grid; gap: 4px; }
  .dt-day { font-size: 0.8125rem; color: var(--a-ink-2); }
  .dt-times { display: flex; gap: 4px; }
  .dt-times .a-time { min-width: 0; flex: 1 1 0; padding: 0 4px; min-height: 34px; font-size: 0.875rem; }
  .dt-book { min-height: 40px; padding: 0 14px; }
  .dt-more { display: flex; margin: 24px auto 0; }
  .dt-empty { display: grid; gap: 16px; justify-items: start; padding: 24px; margin-top: 16px; }
  .dt-empty__actions { display: flex; flex-wrap: wrap; gap: 8px; }

  @media (max-width: 1239px) {
    .dt { grid-template-columns: 248px minmax(0, 1fr); gap: 0 24px; }
    .dt-head, .dt-row { grid-template-columns: 44px minmax(0, 1.3fr) 64px 84px 84px minmax(164px, 1fr) auto; gap: 12px; }
    .dt-photo { width: 44px; height: 44px; }
  }
  @media (max-width: 1099px) {
    .dt { grid-template-columns: minmax(0, 1fr); grid-template-areas: 'bar' 'main'; }
    .dt-open { display: inline-flex; }
    .dt-sort .a-label { display: none; }
    .dt-panel {
      position: fixed; z-index: 60; left: 0; right: 0; bottom: 0; top: auto; max-height: min(88vh, 760px); border-radius: var(--a-r3) var(--a-r3) 0 0; border-bottom: 0;
      transform: translateY(100%); visibility: hidden; transition: transform 0.34s var(--a-ease-out), visibility 0s linear 0.34s;
    }
    .dt-panel.is-open { transform: none; visibility: visible; transition: transform 0.34s var(--a-ease-out); }
    .dt-panel::before { content: ''; position: absolute; top: 6px; left: 50%; width: 40px; height: 3px; margin-left: -20px; border-radius: 2px; background: var(--a-line-2); }
    .dt-close { display: grid; }
    .dt-panel__foot { display: block; padding: 12px 16px calc(12px + env(safe-area-inset-bottom)); border-top: 1px solid var(--a-line); }
    .dt-panel__foot .a-btn { min-height: 48px; }
    .dt-list label, .dt-days label, .dt-seg label { min-height: 44px; }
    .dt-backdrop { position: fixed; inset: 0; z-index: 59; background: rgba(2, 6, 22, 0.7); animation: dt-fade 0.25s var(--a-ease); }
  }
  @keyframes dt-fade { from { opacity: 0; } }
  @media (max-width: 999px) {
    .dt-head { display: none; }
    .dt-rows { display: grid; gap: 10px; margin-top: 14px; }
    .dt-row {
      grid-template-columns: 64px repeat(3, minmax(0, 1fr)); grid-template-areas: 'ph who who who' 'e p r r' 'sl sl sl sl' 'bk bk bk bk';
      gap: 12px; padding: 14px; border: 1px solid var(--a-line); border-radius: var(--a-r2); background: var(--a-panel);
    }
    .dt-row::before { left: -1px; top: -1px; bottom: auto; width: 32px; height: 2px; opacity: 1; }
    .dt-photo { grid-area: ph; width: 64px; height: 64px; }
    .dt-who { grid-area: who; }
    .dt-role { -webkit-line-clamp: 3; }
    .dt-cell { padding-top: 10px; border-top: 1px solid var(--a-line); }
    .dt-cell:nth-of-type(1) { grid-area: e; }
    .dt-cell:nth-of-type(2) { grid-area: p; }
    .dt-rating { grid-area: r; }
    .dt-cap { display: block; }
    .dt-slots { grid-area: sl; grid-template-columns: auto minmax(0, 1fr); align-items: center; gap: 10px; }
    .dt-times .a-time { min-height: 44px; }
    .dt-book { grid-area: bk; min-height: 44px; }
  }
  @media (max-width: 600px) {
    .dt-bar { flex-wrap: wrap; gap: 10px; }
    .dt-count { flex: 1 1 auto; }
    .dt-sort { flex: 1 1 100%; }
    .dt-sort .a-label { display: block; flex: none; }
    .dt-sort .a-select { min-width: 0; width: 100%; }
  }
  @media (max-width: 420px) { .dt-slots { grid-template-columns: minmax(0, 1fr); } }
  @media (prefers-reduced-motion: reduce) {
    .dt-panel, .dt-panel.is-open { transition: none; }
    .dt-backdrop { animation: none; }
  }
</style>
