<script lang="ts">
  // Ultrasound prices for c-scan: groups that open and close, plus a light filter field. Prices come from the clinic's price list.
  import type { ScanGroup } from './scan-data';
  let { groups, phone, phoneHref }: { groups: ScanGroup[]; phone: string; phoneHref: string } = $props();

  let q = $state('');
  let open = $state<Record<string, boolean>>({ [groups[0]?.id ?? '']: true });
  const rub = (n: number) => n.toLocaleString('ru-RU') + ' ₽'; // toLocaleString: the WordPress copy of this list (PHP) knows it
  const norm = (s: string) => s.toLowerCase().replace(/ё/g, 'е');
  // Rough stems so «почки» finds «почек» and «сердце» finds «сердца».
  const stem = (w: string) => (w.length >= 5 ? w.slice(0, -2) : w.length === 4 ? w.slice(0, -1) : w);
  let words = $derived(norm(q).split(/[^a-zа-я0-9]+/).filter(Boolean).map(stem));
  // First look in study names; only if nothing matches, fall back to group words («сосуды» → all vessel scans).
  const pick = (wide: boolean) =>
    groups
      .map((g) => ({ ...g, items: g.items.filter((i) => { const hay = norm(wide ? `${i.name} ${g.title} ${g.keys}` : i.name); return words.every((w) => hay.includes(w)); }) }))
      .filter((g) => g.items.length);
  let shown = $derived.by(() => {
    if (!words.length) return groups;
    const strict = pick(false);
    return strict.length ? strict : pick(true);
  });
  let found = $derived(shown.reduce((s, g) => s + g.items.length, 0));
  const word = (n: number) => { const m10 = n % 10, m100 = n % 100; return m10 === 1 && m100 !== 11 ? 'исследование' : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? 'исследования' : 'исследований'; };
  const min = (g: ScanGroup) => Math.min(...g.items.map((i) => i.price));
  const isOpen = (id: string) => words.length > 0 || !!open[id];
  const EXAMPLES = ['почки', 'сердце', 'вены', 'беременность'];
</script>

<div class="su">
  <div class="su-find">
    <label class="su-find__label" for="su-q">Какое УЗИ ищете?</label>
    <div class="su-field">
      <svg class="su-field__icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></svg>
      <input id="su-q" type="search" bind:value={q} placeholder="Например, почки" autocomplete="off" enterkeyhint="search" />
      {#if q}<button type="button" class="su-clear" onclick={() => (q = '')} aria-label="Очистить поиск">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
      </button>{/if}
    </div>
    <div class="su-ex" role="group" aria-label="Примеры">
      {#each EXAMPLES as e}<button type="button" class="c-chip su-ex__chip" aria-pressed={norm(q) === e} onclick={() => (q = norm(q) === e ? '' : e)}>{e}</button>{/each}
    </div>
    <p class="c-sr" aria-live="polite">{q ? (found ? `Нашлось ${found} ${word(found)}` : 'Ничего не нашлось') : ''}</p>
  </div>

  {#if shown.length}
    <ul class="su-groups">
      {#each shown as g (g.id)}
        <li class="su-group" class:is-open={isOpen(g.id)}>
          <h3 class="su-group__h">
            {#if words.length}
              <!-- While filtering every group with matches is open, so there is nothing to toggle. -->
              <span class="su-group__btn">
                <span class="su-group__t">{g.title}</span>
                <span class="su-group__meta"><span class="c-num">{g.items.length}</span> {word(g.items.length)}</span>
              </span>
            {:else}
              <button type="button" class="su-group__btn" aria-expanded={isOpen(g.id)} aria-controls={`su-list-${g.id}`} onclick={() => (open = { ...open, [g.id]: !open[g.id] })}>
                <span class="su-group__t">{g.title}</span>
                <span class="su-group__meta"><span class="c-num">{g.items.length}</span> {word(g.items.length)}, от <span class="c-num">{rub(min(g))}</span></span>
                <svg class="su-group__chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
              </button>
            {/if}
          </h3>
          <ul class="su-list" id={`su-list-${g.id}`} hidden={!isOpen(g.id)}>
            {#each g.items as i}<li><span>{i.name}</span><b class="c-num">{rub(i.price)}</b></li>{/each}
          </ul>
        </li>
      {/each}
    </ul>
  {:else}
    <div class="su-empty">
      <p><b>Такого УЗИ нет в прайсе.</b> Попробуйте другое слово или позвоните: администратор подскажет, где сделать.</p>
      <a class="c-btn c-btn--line" href={phoneHref}>{phone}</a>
    </div>
  {/if}
</div>

<style>
  .su { display: grid; gap: 20px; }
  .su-find { display: grid; gap: 10px; }
  .su-find__label { font-weight: 600; font-size: 1.0625rem; }
  .su-field { position: relative; display: flex; align-items: center; }
  .su-field__icon { position: absolute; left: 18px; width: 22px; height: 22px; fill: none; stroke: var(--c-muted); stroke-width: 2; stroke-linecap: round; pointer-events: none; }
  .su-field input {
    width: 100%; min-height: 56px; padding: 0 56px 0 52px; border: 0; border-radius: var(--c-r-field); background: var(--c-surface);
    box-shadow: inset 0 0 0 1.5px var(--c-line-strong); font-size: 1.0625rem; transition: box-shadow 0.15s ease;
  }
  .su-field input::placeholder { color: var(--c-muted); opacity: 1; }
  .su-field input:hover { box-shadow: inset 0 0 0 1.5px var(--c-brand); }
  .su-field input:focus-visible { outline: none; box-shadow: inset 0 0 0 2px var(--c-brand), 0 0 0 4px var(--c-brand-soft-2); }
  .su-field input::-webkit-search-cancel-button { display: none; }
  .su-clear { position: absolute; right: 6px; display: grid; place-items: center; width: 44px; height: 44px; border: 0; border-radius: 50%; background: transparent; color: var(--c-muted); cursor: pointer; }
  .su-clear:hover { background: var(--c-brand-soft); color: var(--c-brand); }
  .su-clear svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 2.2; stroke-linecap: round; }
  .su-ex { display: flex; flex-wrap: wrap; gap: 8px; }
  .su-ex__chip { min-height: 44px; padding: 0 16px; font-size: 0.9375rem; }

  .su-groups { list-style: none; display: grid; gap: 10px; }
  .su-group { border-radius: var(--c-r-card); background: var(--c-surface); overflow: hidden; }
  .su-group__h { font-size: inherit; letter-spacing: 0; }
  .su-group__btn {
    display: grid; grid-template-columns: minmax(0, 1fr) auto auto; align-items: center; gap: 4px 16px; width: 100%; min-height: 64px; padding: 14px 18px 14px 24px;
    border: 0; background: transparent; text-align: left; cursor: pointer; border-radius: inherit;
  }
  span.su-group__btn { cursor: default; grid-template-columns: minmax(0, 1fr) auto; }
  .su-group__btn:hover .su-group__chev { background: var(--c-brand-soft); }
  .su-group__btn:focus-visible { outline-offset: -3px; }
  .su-group__t { font-size: 1.125rem; font-weight: 600; letter-spacing: -0.01em; }
  .su-group__meta { font-size: 0.9375rem; color: var(--c-muted); white-space: nowrap; }
  .su-group__chev { width: 40px; height: 40px; padding: 9px; border-radius: 50%; fill: none; stroke: var(--c-brand); stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; transition: transform 0.25s var(--c-ease), background-color 0.15s ease; }
  .su-group.is-open .su-group__chev { transform: rotate(180deg); }
  .su-list { list-style: none; padding: 0 24px 14px; }
  .su-list[hidden] { display: none; }
  .su-list li { display: flex; justify-content: space-between; align-items: baseline; gap: 16px; padding: 12px 0; border-top: 1px dashed var(--c-line-strong); }
  .su-list b { white-space: nowrap; font-weight: 600; }

  .su-empty { display: grid; gap: 14px; justify-items: start; padding: 24px; border-radius: var(--c-r-card); background: var(--c-surface); }
  .su-empty p { margin: 0; }

  @media (prefers-reduced-motion: reduce) { .su-group__chev { transition: none; } }
  @media (max-width: 640px) {
    .su-group__btn { grid-template-columns: minmax(0, 1fr) auto; padding: 12px 10px 12px 18px; }
    .su-group__meta { grid-column: 1; grid-row: 2; white-space: normal; font-size: 0.875rem; }
    .su-group__chev { grid-column: 2; grid-row: 1 / span 2; }
    .su-list { padding: 0 18px 10px; }
    .su-list li { font-size: 0.9375rem; }
  }
</style>
