<script lang="ts">
  // MRI / CT by body area, shown like a scanner's scout image: pick a study type and an area,
  // the planned scan range lights up on the figure, the readout shows prices and when it is done.
  // Prices come from the clinic's price list. "Nearest time" is DEMO until the schedule is connected.
  import type { ScanZone } from '../../lib/featured';
  let { zones, pricesHref, bookHref }: { zones: ScanZone[]; pricesHref: string; bookHref: string } = $props();

  let mode = $state<'mri' | 'ct'>('mri');
  let zoneId = $state('spine');
  let zone = $derived(zones.find((z) => z.id === zoneId)!);
  let studies = $derived(zone[mode]);
  const minOf = (z: ScanZone, m: 'mri' | 'ct') => (z[m].length ? Math.min(...z[m].map((s) => s.price)) : null);
  let from = $derived(minOf(zone, mode));
  const rub = (n: number) => new Intl.NumberFormat('ru-RU').format(n) + ' ₽';
  const DURATION = { mri: '20–40 минут', ct: '5–15 минут' };
  const NEAREST = { mri: 'завтра, 10:00', ct: 'сегодня, 16:30' };
  const WINDOW = { mri: 'мягкие ткани', ct: 'костное окно' };

  // Planned scan range per area in the figure's coordinates (viewBox 0 0 200 440).
  const RANGES: Record<string, [number, number, number, number][]> = {
    head: [[68, 6, 64, 64]],
    neck: [[80, 66, 40, 28]],
    chest: [[50, 94, 100, 94]],
    abdomen: [[54, 190, 92, 62]],
    pelvis: [[56, 254, 88, 54]],
    limbs: [[24, 104, 36, 176], [140, 104, 36, 176], [58, 312, 42, 122], [100, 312, 42, 122]],
    spine: [[88, 72, 24, 236]],
    joints: [[44, 92, 26, 26], [130, 92, 26, 26], [66, 352, 28, 28], [106, 352, 28, 28]],
  };
  // Hit order: big areas first, thin ones on top.
  const HIT_ORDER = ['head', 'neck', 'chest', 'abdomen', 'pelvis', 'limbs', 'spine', 'joints'];

  function setMode(m: 'mri' | 'ct') {
    mode = m;
    if (!zone[m].length) zoneId = (zones.find((z) => z[m].length) ?? zones[0]).id;
  }
  function choose(id: string) {
    const z = zones.find((x) => x.id === id)!;
    if (!z[mode].length) setMode(mode === 'mri' ? 'ct' : 'mri');
    zoneId = id;
  }
  const ribs = [0, 1, 2, 3, 4, 5];
  const vertebrae = Array.from({ length: 17 }, (_, i) => i);
</script>

<div class="sc" class:is-ct={mode === 'ct'}>
  <div class="sc-top">
    <div class="sc-modes" role="radiogroup" aria-label="Вид исследования">
      <button type="button" role="radio" aria-checked={mode === 'mri'} onclick={() => setMode('mri')}>
        <span class="sc-modes__t">МРТ</span><span class="sc-modes__s">без облучения</span>
      </button>
      <button type="button" role="radio" aria-checked={mode === 'ct'} onclick={() => setMode('ct')}>
        <span class="sc-modes__t">КТ</span><span class="sc-modes__s">кости и лёгкие</span>
      </button>
    </div>
    <p class="sc-top__hint">Выберите область на схеме или в списке</p>
  </div>

  <div class="sc-body">
    <div class="sc-view a-frame">
      <svg class="sc-fig" viewBox="0 0 200 440" aria-hidden="true" focusable="false">
        <defs>
          <pattern id="sc-slices" width="6" height="4" patternUnits="userSpaceOnUse">
            <rect width="6" height="0.7" class="sc-slice" />
          </pattern>
          <radialGradient id="sc-tissue" cx="50%" cy="40%" r="60%">
            <stop offset="0" stop-color="#7f97ff" stop-opacity="0.22" />
            <stop offset="1" stop-color="#4d6bff" stop-opacity="0.06" />
          </radialGradient>
        </defs>
        <g class="sc-body-outline">
          <ellipse cx="100" cy="38" rx="24" ry="30" />
          <path d="M89 66 L111 66 L113 94 L87 94 Z" />
          <path d="M62 96 Q100 86 138 96 Q152 100 150 132 L146 190 Q148 250 142 306 L58 306 Q52 250 54 190 L50 132 Q48 100 62 96 Z" />
          <path d="M58 100 Q42 104 38 130 L28 262 Q27 276 35 278 Q43 279 45 266 L58 152 Z" />
          <path d="M142 100 Q158 104 162 130 L172 262 Q173 276 165 278 Q157 279 155 266 L142 152 Z" />
          <path d="M62 306 L60 420 Q60 432 74 432 L92 432 Q98 432 98 422 L100 318 L102 422 Q102 432 108 432 L126 432 Q140 432 140 420 L138 306 Z" />
        </g>
        <g class="sc-inner">
          {#each vertebrae as i}<rect x="95" y={78 + i * 13} width="10" height="9" rx="2" />{/each}
          {#each ribs as i}
            <path d={`M96 ${108 + i * 12} Q76 ${104 + i * 12} 64 ${118 + i * 12}`} />
            <path d={`M104 ${108 + i * 12} Q124 ${104 + i * 12} 136 ${118 + i * 12}`} />
          {/each}
          <path d="M66 262 Q100 250 134 262 Q138 290 116 300 L84 300 Q62 290 66 262 Z" />
          <path d="M80 312 L78 420 M120 312 L122 420" />
          <circle cx="80" cy="366" r="6" /><circle cx="120" cy="366" r="6" />
          <ellipse cx="100" cy="34" rx="15" ry="18" />
        </g>
        {#each Object.entries(RANGES) as [id, boxes]}
          <g class="sc-range" class:is-on={zoneId === id}>
            {#each boxes as [x, y, w, h]}
              <rect {x} {y} width={w} height={h} class="sc-range__fill" />
              <rect {x} {y} width={w} height={h} fill="url(#sc-slices)" />
              <rect {x} {y} width={w} height={h} class="sc-range__edge" />
              <rect x={x + w / 2 - 2} y={y - 2} width="4" height="4" class="sc-range__handle" />
              <rect x={x + w / 2 - 2} y={y + h - 2} width="4" height="4" class="sc-range__handle" />
            {/each}
          </g>
        {/each}
        {#each HIT_ORDER as id}
          <g class="sc-hit" role="presentation" onclick={() => choose(id)}>
            {#each RANGES[id] as [x, y, w, h]}<rect {x} {y} width={w} height={h} />{/each}
          </g>
        {/each}
      </svg>

      <div class="sc-ticks sc-ticks--l" aria-hidden="true"></div>
      <div class="sc-ticks sc-ticks--b" aria-hidden="true"></div>
      <p class="sc-tag sc-tag--tl" aria-hidden="true"><b>{mode === 'mri' ? 'МРТ 1,5 Тл' : 'КТ'}</b><span>фронтальная проекция</span></p>
      <p class="sc-tag sc-tag--tr" aria-hidden="true"><span>зона</span><b>{zone.title}</b></p>
      <p class="sc-tag sc-tag--bl" aria-hidden="true"><span>окно</span><b>{WINDOW[mode]}</b></p>
      <p class="sc-tag sc-tag--r" aria-hidden="true">П</p>
      <p class="sc-tag sc-tag--l" aria-hidden="true">Л</p>
      <div class="sc-veil" aria-hidden="true"></div>
      <div class="sc-beam" aria-hidden="true"></div>
    </div>

    <ul class="sc-zones" aria-label="Область исследования">
      {#each zones as z}
        {@const p = minOf(z, mode)}
        <li>
          <button type="button" aria-pressed={zoneId === z.id} class:is-other={!p} onclick={() => choose(z.id)}>
            <span class="sc-zones__t">{z.title}</span>
            <span class="sc-zones__p">{p ? `от ${rub(p)}` : mode === 'mri' ? 'только КТ' : 'только МРТ'}</span>
          </button>
        </li>
      {/each}
    </ul>

    <section class="sc-read" aria-live="polite" aria-labelledby="sc-read-title">
      <h3 id="sc-read-title" class="sc-read__title">{mode === 'mri' ? 'МРТ' : 'КТ'}: {zone.title.toLowerCase()}</h3>
      <p class="sc-read__hint">{zone.hint}</p>
      <dl class="sc-facts">
        {#if from}<div><dt>Стоимость</dt><dd>от {rub(from)}</dd></div>{/if}
        <div><dt>Длительность</dt><dd>{DURATION[mode]}</dd></div>
        <div><dt>Ближайшее время<span class="sc-star" aria-hidden="true">*</span></dt><dd>{NEAREST[mode]}</dd></div>
      </dl>
      <p class="sc-when"><span>Когда назначают</span>{mode === 'mri' ? zone.mriWhen : zone.ctWhen}</p>
      <table class="sc-studies">
        <caption class="a-sr">Цены: {mode === 'mri' ? 'МРТ' : 'КТ'}, {zone.title.toLowerCase()}</caption>
        <tbody>
          {#each studies as s}<tr><th scope="row">{s.name}</th><td>{rub(s.price)}</td></tr>{/each}
        </tbody>
      </table>
      <div class="sc-actions">
        <a class="a-btn a-btn--rec" href={bookHref}>Записаться на {mode === 'mri' ? 'МРТ' : 'КТ'}</a>
        <a class="a-btn a-btn--line" href={pricesHref}>Все цены</a>
      </div>
      <p class="sc-demo"><span aria-hidden="true">*</span> В макете время условное.</p>
    </section>
  </div>
</div>

<style>
  .sc { --zone: var(--a-signal); display: grid; background: var(--a-bg-2); border: 1px solid var(--a-line-2); border-radius: var(--a-r3); overflow: hidden; }
  .sc-top { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 16px; padding: 8px; border-bottom: 1px solid var(--a-line); background: var(--a-panel); }
  .sc-top__hint { padding-right: 10px; font-size: 0.8125rem; color: var(--a-muted); }
  .sc-modes { display: grid; grid-template-columns: 1fr 1fr; gap: 4px; padding: 3px; border: 1px solid var(--a-line); border-radius: var(--a-r2); background: var(--a-bg); }
  .sc-modes button { display: flex; align-items: center; gap: 8px; min-height: 40px; padding: 0 14px; border: 0; border-radius: var(--a-r1); background: none; color: var(--a-ink-2); cursor: pointer; transition: background-color 0.2s var(--a-ease), color 0.2s var(--a-ease); }
  .sc-modes button:hover { color: var(--a-ink); }
  .sc-modes button[aria-checked='true'] { background: var(--a-panel-2); color: var(--a-ink); box-shadow: inset 0 -2px 0 var(--a-signal); }
  .sc-modes__t { font: 500 1rem/1 var(--a-display); }
  .sc-modes__s { font-size: 0.8125rem; color: var(--a-muted); }

  .sc-body { display: grid; grid-template-columns: minmax(200px, 0.82fr) minmax(0, 1.18fr); grid-template-areas: 'view read' 'zones zones'; }
  .sc-view {
    grid-area: view; position: relative; display: grid; place-items: center; min-height: 440px; padding: 34px 28px 30px; overflow: hidden;
    background: radial-gradient(ellipse 70% 60% at 50% 45%, rgba(77, 107, 255, 0.1), transparent 70%), #030821;
    border-right: 1px solid var(--a-line);
  }
  .sc-view::after { content: ''; position: absolute; inset: 0; pointer-events: none; background: linear-gradient(var(--a-line) 0 0) 50% 0 / 1px 100% no-repeat, linear-gradient(var(--a-line) 0 0) 0 50% / 100% 1px no-repeat; opacity: 0.5; }
  .sc-fig { position: relative; z-index: 1; height: 400px; width: auto; max-width: 100%; }
  .sc-body-outline :global(*) { fill: url(#sc-tissue); stroke: #8ea2ff; stroke-opacity: 0.55; stroke-width: 0.9; }
  .sc-inner :global(*) { fill: none; stroke: #c3cdf0; stroke-opacity: 0.22; stroke-width: 0.8; }
  .sc-inner rect { fill: rgba(195, 205, 240, 0.08); }
  .sc-slice { fill: var(--zone); opacity: 0.55; }
  .sc-range { opacity: 0; transition: opacity 0.3s var(--a-ease); }
  .sc-range.is-on { opacity: 1; }
  .sc-range__fill { fill: var(--zone); fill-opacity: 0.1; }
  .sc-range__edge { fill: none; stroke: var(--zone); stroke-width: 1.1; }
  .sc-range__handle { fill: var(--zone); }
  .sc-hit rect { fill: transparent; cursor: pointer; }
  .sc-hit:hover rect { fill: rgba(169, 187, 255, 0.08); }

  .sc-ticks { position: absolute; pointer-events: none; }
  .sc-ticks--l { left: 0; top: 30px; bottom: 30px; width: 10px; background: linear-gradient(var(--a-line-2) 1px, transparent 1px) 0 0 / 10px 40px repeat-y, linear-gradient(var(--a-line) 1px, transparent 1px) 0 0 / 5px 8px repeat-y; }
  .sc-ticks--b { left: 30px; right: 30px; bottom: 0; height: 10px; background: linear-gradient(90deg, var(--a-line-2) 1px, transparent 1px) 0 100% / 40px 10px repeat-x, linear-gradient(90deg, var(--a-line) 1px, transparent 1px) 0 100% / 8px 5px repeat-x; }
  .sc-tag { position: absolute; z-index: 2; display: grid; gap: 1px; font-size: 0.75rem; line-height: 1.3; color: var(--a-muted); pointer-events: none; }
  .sc-tag b { font-weight: 500; color: var(--a-ink); font-size: 0.8125rem; }
  .sc-tag--tl { left: 16px; top: 12px; }
  .sc-tag--tr { right: 14px; top: 12px; text-align: right; }
  .sc-tag--tr b { color: var(--zone); }
  .sc-tag--bl { left: 18px; bottom: 16px; }
  .sc-tag--r, .sc-tag--l { top: 50%; transform: translateY(-50%); font-weight: 600; color: var(--a-ink-2); }
  .sc-tag--r { left: 18px; }
  .sc-tag--l { right: 16px; }

  /* One scan sweep on load: the beam runs top to bottom and the veil uncovers the figure behind it. */
  .sc-veil, .sc-beam { position: absolute; inset: 0; z-index: 3; pointer-events: none; display: none; }
  @media (prefers-reduced-motion: no-preference) {
    .sc-veil { display: block; background: #030821; transform-origin: 50% 100%; transform: scaleY(0); animation: sc-veil 1.7s cubic-bezier(0.45, 0, 0.2, 1) 0.25s backwards; }
    .sc-beam { display: block; border-bottom: 2px solid var(--a-signal); transform: translateY(100%); opacity: 0; animation: sc-beam 1.7s cubic-bezier(0.45, 0, 0.2, 1) 0.25s backwards; }
    .sc-beam::after { content: ''; position: absolute; left: 0; right: 0; bottom: 0; height: 56px; background: linear-gradient(to top, rgba(232, 108, 0, 0.28), transparent); }
  }
  @keyframes sc-veil { from { transform: scaleY(1); } to { transform: scaleY(0); } }
  @keyframes sc-beam { 0% { transform: translateY(-100%); opacity: 1; } 92% { opacity: 1; } 100% { transform: translateY(0); opacity: 0; } }

  .sc-zones { grid-area: zones; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); border-top: 1px solid var(--a-line); }
  .sc-zones li { display: grid; }
  .sc-zones li:not(:nth-child(4n)) { border-right: 1px solid var(--a-line); }
  .sc-zones li:nth-child(n + 5) { border-top: 1px solid var(--a-line); }
  .sc-zones button { display: grid; gap: 2px; align-content: center; min-height: 60px; padding: 10px 14px; border: 0; background: none; text-align: left; color: var(--a-ink); cursor: pointer; position: relative; transition: background-color 0.15s var(--a-ease); }
  .sc-zones button:hover { background: var(--a-panel); }
  .sc-zones button::before { content: ''; position: absolute; left: 0; top: 0; width: 0; height: 2px; background: var(--zone); transition: width 0.25s var(--a-ease); }
  .sc-zones button[aria-pressed='true'] { background: var(--a-panel); }
  .sc-zones button[aria-pressed='true']::before { width: 100%; }
  .sc-zones button:focus-visible { outline-offset: -2px; }
  .sc-zones__t { font-weight: 500; font-size: 0.9375rem; }
  .sc-zones__p { font-size: 0.8125rem; color: var(--a-muted); }
  .sc-zones button.is-other .sc-zones__t { color: var(--a-ink-2); }

  .sc-read { grid-area: read; display: grid; align-content: start; gap: 14px; padding: 22px 24px; min-width: 0; }
  .sc-read__title { font: 500 1.375rem/1.2 var(--a-display); letter-spacing: -0.01em; }
  .sc-read__hint { margin-top: -8px; font-size: 0.875rem; color: var(--a-muted); }
  .sc-facts { display: grid; grid-template-columns: repeat(3, auto); justify-content: start; gap: 4px 0; margin: 0; border: 1px solid var(--a-line); border-radius: var(--a-r2); }
  .sc-facts div { padding: 8px 14px; }
  .sc-facts div + div { border-left: 1px solid var(--a-line); }
  .sc-facts dt { font-size: 0.75rem; color: var(--a-muted); white-space: nowrap; }
  .sc-facts dd { margin: 0; font-weight: 600; white-space: nowrap; }
  .sc-facts div:first-child dd { color: var(--a-signal-hi); }
  .sc-star { color: var(--a-signal-hi); }
  .sc-when { display: grid; gap: 2px; font-size: 0.9375rem; line-height: 1.5; color: var(--a-ink-2); }
  .sc-when span { font-size: 0.75rem; color: var(--a-muted); }
  .sc-studies { width: 100%; border-collapse: collapse; font-size: 0.9375rem; }
  .sc-studies th, .sc-studies td { padding: 8px 0; border-top: 1px solid var(--a-line); vertical-align: top; }
  .sc-studies tr:last-child > * { border-bottom: 1px solid var(--a-line); }
  .sc-studies th { font-weight: 400; text-align: left; padding-right: 16px; }
  .sc-studies td { text-align: right; font-weight: 600; white-space: nowrap; }
  .sc-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 2px; }
  .sc-demo { font-size: 0.75rem; color: var(--a-muted); }

  @media (max-width: 1239px) and (min-width: 761px) {
    .sc-facts { grid-template-columns: 1fr 1fr; }
    .sc-facts div:nth-child(3) { grid-column: 1 / -1; border-left: 0; border-top: 1px solid var(--a-line); }
  }
  @media (max-width: 760px) {
    .sc-top { padding: 6px; }
    .sc-top__hint { display: none; }
    .sc-modes { width: 100%; }
    .sc-modes button { justify-content: center; min-height: 44px; }
    .sc-body { grid-template-columns: 132px minmax(0, 1fr); grid-template-areas: 'view zones' 'read read'; }
    .sc-view { min-height: 0; padding: 26px 10px 22px; }
    .sc-fig { height: auto; width: 100%; }
    .sc-tag--tl span, .sc-tag--bl, .sc-tag--tr { display: none; }
    .sc-tag--tl { left: 10px; top: 6px; }
    .sc-tag--r { left: 6px; } .sc-tag--l { right: 6px; }
    .sc-zones { grid-template-columns: 1fr; border-top: 0; align-content: start; }
    .sc-zones li:not(:nth-child(4n)) { border-right: 0; }
    .sc-zones li + li { border-top: 1px solid var(--a-line); }
    .sc-zones button { min-height: 48px; padding: 6px 12px; }
    .sc-zones button::before { width: 2px; height: 0; transition: height 0.25s var(--a-ease); }
    .sc-zones button[aria-pressed='true']::before { width: 2px; height: 100%; }
    .sc-read { border-top: 1px solid var(--a-line); padding: 18px 16px; }
    .sc-facts { grid-template-columns: 1fr 1fr; }
    .sc-facts div:nth-child(3) { grid-column: 1 / -1; border-left: 0; border-top: 1px solid var(--a-line); }
    .sc-actions .a-btn { flex: 1 1 auto; }
  }
  @media (prefers-reduced-motion: reduce) {
    .sc-range, .sc-zones button::before { transition: none; }
  }
</style>
