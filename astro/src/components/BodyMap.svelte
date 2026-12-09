<script lang="ts">
  // MRI / CT by body area: pick a study type and a part of the body, see prices, duration, when it is done and book.
  // Prices come from the clinic's price list. "Nearest time" is DEMO until the schedule is connected.
  import type { ScanZone } from '../lib/featured';
  let { zones, pricesHref, bookHref }: { zones: ScanZone[]; pricesHref: string; bookHref: string } = $props();

  let mode = $state<'mri' | 'ct'>('mri');
  let zoneId = $state('spine');

  let zone = $derived(zones.find((z) => z.id === zoneId)!);
  let studies = $derived(zone[mode]);
  let from = $derived(studies.length ? Math.min(...studies.map((s) => s.price)) : null);
  const rub = (n: number) => new Intl.NumberFormat('ru-RU').format(n) + ' ₽';
  const DURATION = { mri: '20–40 минут', ct: '5–15 минут' };
  const NEAREST = { mri: 'завтра, 10:00', ct: 'сегодня, 16:30' };

  function setMode(m: 'mri' | 'ct') {
    mode = m;
    if (!zone[m].length) zoneId = (zones.find((z) => z[m].length) ?? zones[0]).id;
  }
  function choose(id: string) {
    const z = zones.find((x) => x.id === id)!;
    if (!z[mode].length) setMode(mode === 'mri' ? 'ct' : 'mri');
    zoneId = id;
  }
  const isOn = (id: string) => zoneId === id;
</script>

<div class="bm" class:is-ct={mode === 'ct'}>
  <div class="bm-modes" role="radiogroup" aria-label="Вид исследования">
    <button type="button" role="radio" aria-checked={mode === 'mri'} onclick={() => setMode('mri')}>
      <span class="bm-modes__t">МРТ</span><span class="bm-modes__s">мягкие ткани, без облучения</span>
    </button>
    <button type="button" role="radio" aria-checked={mode === 'ct'} onclick={() => setMode('ct')}>
      <span class="bm-modes__t">КТ</span><span class="bm-modes__s">кости и лёгкие, быстро</span>
    </button>
  </div>

  <div class="bm-grid">
    <!-- Pointer shortcut; the list of areas next to it is the accessible control. -->
    <svg class="bm-figure" viewBox="0 0 200 440" aria-hidden="true" focusable="false">
      <g class="bm-base">
        <path d="M54 100 Q40 104 36 130 L26 262 Q25 276 34 278 Q42 279 44 266 L58 150 Z" />
        <path d="M146 100 Q160 104 164 130 L174 262 Q175 276 166 278 Q158 279 156 266 L142 150 Z" />
        <path d="M64 300 L60 420 Q60 432 74 432 L92 432 Q98 432 98 422 L100 316 L102 422 Q102 432 108 432 L126 432 Q140 432 140 420 L136 300 Z" />
      </g>
      <g class="bm-zone" class:is-on={isOn('limbs')} onclick={() => choose('limbs')} role="presentation">
        <path d="M54 100 Q40 104 36 130 L26 262 Q25 276 34 278 Q42 279 44 266 L58 150 Z" />
        <path d="M146 100 Q160 104 164 130 L174 262 Q175 276 166 278 Q158 279 156 266 L142 150 Z" />
        <path d="M64 312 L60 420 Q60 432 74 432 L92 432 Q98 432 98 422 L99 312 Z M101 312 L102 422 Q102 432 108 432 L126 432 Q140 432 140 420 L136 312 Z" />
      </g>
      <ellipse class="bm-zone" class:is-on={isOn('head')} onclick={() => choose('head')} role="presentation" cx="100" cy="40" rx="26" ry="31" />
      <rect class="bm-zone" class:is-on={isOn('neck')} onclick={() => choose('neck')} role="presentation" x="87" y="70" width="26" height="24" rx="8" />
      <path class="bm-zone" class:is-on={isOn('chest')} onclick={() => choose('chest')} role="presentation" d="M60 96 Q100 88 140 96 Q150 100 148 130 L144 186 L56 186 L52 130 Q50 100 60 96 Z" />
      <path class="bm-zone" class:is-on={isOn('abdomen')} onclick={() => choose('abdomen')} role="presentation" d="M56 190 L144 190 L142 252 L58 252 Z" />
      <path class="bm-zone" class:is-on={isOn('pelvis')} onclick={() => choose('pelvis')} role="presentation" d="M58 256 L142 256 Q144 280 138 306 L62 306 Q56 280 58 256 Z" />
      <g class="bm-zone bm-zone--spine" class:is-on={isOn('spine')} onclick={() => choose('spine')} role="presentation">
        <rect x="94" y="76" width="12" height="230" rx="6" class="bm-hit" />
        {#each Array.from({ length: 17 }, (_, i) => i) as i}<rect x="95" y={80 + i * 13} width="10" height="9" rx="3" />{/each}
      </g>
      <g class="bm-zone bm-zone--joints" class:is-on={isOn('joints')} onclick={() => choose('joints')} role="presentation">
        <circle cx="56" cy="104" r="9" /><circle cx="144" cy="104" r="9" />
        <circle cx="40" cy="196" r="8" /><circle cx="160" cy="196" r="8" />
        <circle cx="80" cy="300" r="9" /><circle cx="120" cy="300" r="9" />
        <circle cx="80" cy="370" r="9" /><circle cx="120" cy="370" r="9" />
      </g>
    </svg>

    <div class="bm-side">
      <ul class="bm-zones" aria-label="Область исследования">
        {#each zones as z}
          <li>
            <button type="button" aria-pressed={zoneId === z.id} class:is-other={!z[mode].length} onclick={() => choose(z.id)}>
              <span class="bm-zones__t">{z.title}</span>
              <span class="bm-zones__s">{z[mode].length ? z.hint : mode === 'mri' ? 'Делаем только КТ' : 'Делаем только МРТ'}</span>
            </button>
          </li>
        {/each}
      </ul>

      <section class="bm-card" aria-live="polite" aria-labelledby="bm-card-title">
        <h3 id="bm-card-title" class="bm-card__title">{mode === 'mri' ? 'МРТ' : 'КТ'}: {zone.title.toLowerCase()}</h3>
        <dl class="bm-facts">
          {#if from}<div><dt>Стоимость</dt><dd>от {rub(from)}</dd></div>{/if}
          <div><dt>Длительность</dt><dd>{DURATION[mode]}</dd></div>
          <div><dt>Ближайшая запись</dt><dd>{NEAREST[mode]}</dd></div>
        </dl>
        <p class="bm-when"><strong>Когда назначают.</strong> {mode === 'mri' ? zone.mriWhen : zone.ctWhen}</p>
        <ul class="bm-studies">
          {#each studies as s}<li><span>{s.name}</span><span class="bm-studies__p">{rub(s.price)}</span></li>{/each}
        </ul>
        <div class="bm-actions">
          <a class="btn btn--primary" href={bookHref}>Записаться на {mode === 'mri' ? 'МРТ' : 'КТ'}</a>
          <a class="btn btn--ghost" href={pricesHref}>Все цены</a>
        </div>
      </section>
    </div>
  </div>
</div>

<style>
  .bm { --zone: var(--brand, #001a8b); display: grid; gap: 24px; }
  .bm.is-ct { --zone: var(--accent, #e86c00); }
  .bm-modes { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; max-width: 560px; padding: 6px; border-radius: var(--radius-l, 20px); background: var(--tint, #e8eefa); }
  .bm-modes button { display: grid; gap: 2px; justify-items: start; text-align: left; min-height: 56px; padding: 10px 16px; border: 0; border-radius: calc(var(--radius-l, 20px) - 6px); background: transparent; color: var(--ink, #13233a); font: inherit; cursor: pointer; transition: background-color 0.2s ease, box-shadow 0.2s ease; }
  .bm-modes button[aria-checked='true'] { background: var(--surface, #fff); box-shadow: 0 6px 18px -12px rgba(16, 34, 58, 0.5); }
  .bm-modes__t { font-family: var(--font-display, inherit); font-weight: 700; font-size: 1.25rem; }
  .bm-modes__s { font-size: 0.875rem; color: var(--muted, #4f5e72); }
  .bm-modes button:focus-visible, .bm-zones button:focus-visible { outline: 3px solid var(--focus, #001a8b); outline-offset: 2px; }

  .bm-grid { display: grid; grid-template-columns: minmax(200px, 300px) 1fr; gap: clamp(24px, 4vw, 56px); align-items: start; }
  .bm-figure { width: 100%; height: auto; position: sticky; top: calc(var(--header-h, 76px) + 24px); }
  .bm-base path { fill: var(--tint, #e8eefa); }
  .bm-zone { fill: var(--tint, #e8eefa); stroke: var(--line-strong, #b9c5d6); stroke-width: 1.5; cursor: pointer; transition: fill 0.25s ease, stroke 0.25s ease; }
  .bm-zone:hover { fill: color-mix(in srgb, var(--zone) 18%, var(--tint, #e8eefa)); }
  .bm-zone.is-on, g.bm-zone.is-on :is(path, rect, circle) { fill: var(--zone); stroke: var(--zone); }
  g.bm-zone > * { transition: fill 0.25s ease, stroke 0.25s ease; }
  .bm-zone--spine rect { fill: var(--surface, #fff); stroke: var(--line-strong, #b9c5d6); }
  .bm-zone--spine .bm-hit { fill: transparent; stroke: none; }
  .bm-zone--spine.is-on rect:not(.bm-hit) { fill: var(--zone); stroke: var(--surface, #fff); }
  .bm-zone--joints circle { fill: var(--surface, #fff); }
  g.bm-zone--spine.is-on .bm-hit { fill: transparent; stroke: none; }

  .bm-side { display: grid; grid-template-columns: minmax(220px, 0.8fr) minmax(0, 1.2fr); gap: 20px; align-items: start; }
  .bm-zones { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; }
  .bm-zones button { width: 100%; display: grid; gap: 2px; text-align: left; padding: 12px 14px; border: 1px solid var(--line, #dde4ee); border-radius: var(--radius-s, 10px); background: var(--surface, #fff); color: var(--ink, #13233a); font: inherit; cursor: pointer; transition: border-color 0.15s ease, background-color 0.15s ease; }
  .bm-zones button:hover { border-color: var(--zone); }
  .bm-zones button[aria-pressed='true'] { border-color: var(--zone); box-shadow: inset 3px 0 0 var(--zone); }
  .bm-zones button.is-other { background: transparent; border-style: dashed; }
  .bm-zones button { padding-block: 10px; }
  .bm-zones__t { font-weight: 600; }
  .bm-zones__s { font-size: 0.875rem; color: var(--muted, #4f5e72); }

  .bm-card { display: grid; gap: 16px; padding: clamp(20px, 2.4vw, 28px); border-radius: var(--radius-l, 20px); background: var(--surface, #fff); border: 1px solid var(--line, #dde4ee); box-shadow: 0 24px 48px -36px rgba(16, 34, 58, 0.45); position: sticky; top: calc(var(--header-h, 76px) + 24px); }
  .bm-card__title { margin: 0; font-size: 1.5rem; }
  .bm-facts { display: grid; grid-template-columns: repeat(3, auto); justify-content: start; gap: 8px 28px; margin: 0; }
  .bm-facts dt { font-size: 0.8125rem; color: var(--muted, #4f5e72); }
  .bm-facts dd { margin: 0; font-weight: 700; font-variant-numeric: tabular-nums; }
  .bm-when { margin: 0; font-size: 0.9375rem; line-height: 1.5; }
  .bm-studies { list-style: none; margin: 0; padding: 0; border-top: 1px solid var(--line, #dde4ee); }
  .bm-studies li { display: flex; justify-content: space-between; gap: 16px; padding: 10px 0; border-bottom: 1px solid var(--line, #dde4ee); font-size: 0.9375rem; }
  .bm-studies__p { font-weight: 600; white-space: nowrap; font-variant-numeric: tabular-nums; }
  .bm-actions { display: flex; flex-wrap: wrap; gap: 10px; }

  @media (max-width: 1099px) {
    .bm-side { grid-template-columns: 1fr; }
    .bm-zones { grid-template-columns: repeat(auto-fill, minmax(min(100%, 200px), 1fr)); }
    .bm-card { position: static; }
  }
  @media (max-width: 760px) {
    .bm-grid { grid-template-columns: 112px minmax(0, 1fr); gap: 16px; }
    .bm-figure { position: static; }
    .bm-zones { grid-template-columns: 1fr; gap: 4px; }
    .bm-zones button { padding: 10px 12px; }
    .bm-zones__s { display: none; }
    .bm-side { display: contents; }
    .bm-card { grid-column: 1 / -1; }
    .bm-facts { grid-template-columns: 1fr 1fr; }
    .bm-modes__s { font-size: 0.8125rem; }
  }
  @media (prefers-reduced-motion: reduce) { .bm-zone, g.bm-zone > * { transition: none; } }
</style>
