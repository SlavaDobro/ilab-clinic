<script lang="ts">
  // MRI / CT by body area, told as the assistant's answer: "Что хотите обследовать?" → prices, duration, when it is done.
  // Prices come from the clinic's price list. "Nearest time" is DEMO until the schedule is connected.
  import type { ScanZone } from '../../lib/featured';
  let { zones, pricesHref, compare }: { zones: ScanZone[]; pricesHref: string; compare: [string, string, string][] } = $props();

  let mode = $state<'mri' | 'ct'>('mri');
  let zoneId = $state('spine');
  let zone = $derived(zones.find((z) => z.id === zoneId)!);
  let studies = $derived(zone[mode]);
  let from = $derived(studies.length ? Math.min(...studies.map((s) => s.price)) : null);
  const rub = (n: number) => new Intl.NumberFormat('ru-RU').format(n) + ' ₽';
  const DURATION = { mri: '20–40 минут', ct: '5–15 минут' };
  const NEAREST = { mri: 'завтра, 10:00', ct: 'сегодня, 16:30' };
  const NAME = { mri: 'МРТ', ct: 'КТ' };
  const MODES = ['mri', 'ct'] as const;

  function setMode(m: 'mri' | 'ct') {
    mode = m;
    if (!zone[m].length) zoneId = (zones.find((z) => z[m].length) ?? zones[0]).id;
  }
  function choose(id: string) {
    const z = zones.find((x) => x.id === id)!;
    if (!z[mode].length) mode = mode === 'mri' ? 'ct' : 'mri';
    zoneId = id;
  }
  const on = (id: string) => zoneId === id;
</script>

<div class="sa" class:is-ct={mode === 'ct'}>
  <div class="sa-figure-wrap">
    <!-- Pointer shortcut; the chips next to it are the accessible control. -->
    <svg class="sa-figure" viewBox="0 0 200 440" aria-hidden="true" focusable="false">
      <g class="sa-base">
        <path d="M54 100 Q40 104 36 130 L26 262 Q25 276 34 278 Q42 279 44 266 L58 150 Z" />
        <path d="M146 100 Q160 104 164 130 L174 262 Q175 276 166 278 Q158 279 156 266 L142 150 Z" />
        <path d="M64 300 L60 420 Q60 432 74 432 L92 432 Q98 432 98 422 L100 316 L102 422 Q102 432 108 432 L126 432 Q140 432 140 420 L136 300 Z" />
      </g>
      <g class="sa-zone" class:is-on={on('limbs')} onclick={() => choose('limbs')} role="presentation">
        <path d="M54 100 Q40 104 36 130 L26 262 Q25 276 34 278 Q42 279 44 266 L58 150 Z" />
        <path d="M146 100 Q160 104 164 130 L174 262 Q175 276 166 278 Q158 279 156 266 L142 150 Z" />
        <path d="M64 312 L60 420 Q60 432 74 432 L92 432 Q98 432 98 422 L99 312 Z M101 312 L102 422 Q102 432 108 432 L126 432 Q140 432 140 420 L136 312 Z" />
      </g>
      <ellipse class="sa-zone" class:is-on={on('head')} onclick={() => choose('head')} role="presentation" cx="100" cy="40" rx="26" ry="31" />
      <rect class="sa-zone" class:is-on={on('neck')} onclick={() => choose('neck')} role="presentation" x="87" y="70" width="26" height="24" rx="8" />
      <path class="sa-zone" class:is-on={on('chest')} onclick={() => choose('chest')} role="presentation" d="M60 96 Q100 88 140 96 Q150 100 148 130 L144 186 L56 186 L52 130 Q50 100 60 96 Z" />
      <path class="sa-zone" class:is-on={on('abdomen')} onclick={() => choose('abdomen')} role="presentation" d="M56 190 L144 190 L142 252 L58 252 Z" />
      <path class="sa-zone" class:is-on={on('pelvis')} onclick={() => choose('pelvis')} role="presentation" d="M58 256 L142 256 Q144 280 138 306 L62 306 Q56 280 58 256 Z" />
      <g class="sa-zone sa-zone--spine" class:is-on={on('spine')} onclick={() => choose('spine')} role="presentation">
        <rect x="94" y="76" width="12" height="230" rx="6" class="sa-hit" />
        {#each Array.from({ length: 17 }, (_, i) => i) as i}<rect x="95" y={80 + i * 13} width="10" height="9" rx="3" />{/each}
      </g>
      <g class="sa-zone sa-zone--joints" class:is-on={on('joints')} onclick={() => choose('joints')} role="presentation">
        <circle cx="56" cy="104" r="9" /><circle cx="144" cy="104" r="9" />
        <circle cx="40" cy="196" r="8" /><circle cx="160" cy="196" r="8" />
        <circle cx="80" cy="300" r="9" /><circle cx="120" cy="300" r="9" />
        <circle cx="80" cy="370" r="9" /><circle cx="120" cy="370" r="9" />
      </g>
    </svg>
  </div>

  <div class="sa-talk">
    <div class="c-says">
      <span class="c-orb c-orb--s" aria-hidden="true"><span class="c-orb__glow"></span><span class="c-orb__core"></span></span>
      <div class="sa-steps">
        <div class="c-bubble sa-q">
          <p>Нажмите на схему или выберите область.</p>
          <div class="sa-chips" role="group" aria-label="Область исследования">
            {#each zones as z}<button type="button" class="c-chip" aria-pressed={zoneId === z.id} onclick={() => choose(z.id)}>{z.title}</button>{/each}
          </div>
        </div>
        <div class="c-bubble sa-q">
          <p>МРТ или КТ?</p>
          <div class="sa-modes" role="radiogroup" aria-label="Вид исследования">
            {#each MODES as m}
              <button type="button" role="radio" aria-checked={mode === m} disabled={!zone[m].length} onclick={() => setMode(m)}>
                <span class="sa-modes__t">{NAME[m]}</span>
                <span class="sa-modes__s">{!zone[m].length ? `Для этой области не делаем` : m === 'mri' ? 'Мягкие ткани, без облучения' : 'Кости и лёгкие, быстро'}</span>
              </button>
            {/each}
          </div>
        </div>
      </div>
    </div>

    <section class="sa-card" aria-live="polite" aria-labelledby="sa-card-title">
      <h3 id="sa-card-title">{NAME[mode]}: {zone.title.toLowerCase()}</h3>
      <p class="sa-zone-hint">{zone.hint}</p>
      <dl class="sa-facts">
        {#if from}<div><dt>Стоимость</dt><dd class="c-num">от {rub(from)}</dd></div>{/if}
        <div><dt>Длительность</dt><dd>{DURATION[mode]}</dd></div>
        <div><dt>Ближайшая запись</dt><dd>{NEAREST[mode]}<span class="sa-demo">в макете условно</span></dd></div>
      </dl>
      <p class="sa-when"><b>Когда назначают.</b> {mode === 'mri' ? zone.mriWhen : zone.ctWhen}</p>
      <ul class="sa-list">{#each studies as s}<li><span>{s.name}</span><b class="c-num">{rub(s.price)}</b></li>{/each}</ul>
      <div class="sa-actions">
        <a class="c-btn c-btn--primary" href="tel:+78314205555">Записаться на {NAME[mode]}</a>
        <a class="c-btn c-btn--line" href={pricesHref}>Все цены диагностики</a>
      </div>
    </section>

    <details class="sa-compare">
      <summary>Чем МРТ отличается от КТ</summary>
      <table>
        <thead><tr><td></td><th scope="col">МРТ</th><th scope="col">КТ</th></tr></thead>
        <tbody>{#each compare as [k, a, b]}<tr><th scope="row">{k}</th><td>{a}</td><td>{b}</td></tr>{/each}</tbody>
      </table>
      <p>Какое исследование подойдёт, решает врач. Не знаете, что выбрать? Позвоните <a href="tel:+78314205555">+7 (831) 420-55-55</a>, администратор подскажет.</p>
    </details>
  </div>
</div>

<style>
  .sa { --zone: var(--c-brand); display: grid; grid-template-columns: minmax(180px, 260px) minmax(0, 1fr); gap: clamp(20px, 4vw, 56px); align-items: start; }
  .sa.is-ct { --zone: var(--c-accent); }
  .sa-figure-wrap { position: sticky; top: calc(var(--c-header-h) + 24px); padding: 24px 20px; border-radius: 120px 120px 40px 40px; background: radial-gradient(circle at 50% 20%, #fff, var(--c-brand-soft) 70%); }
  .sa-figure { width: 100%; height: auto; display: block; }
  .sa-base path { fill: #fff; }
  .sa-zone { fill: #fff; stroke: var(--c-line-strong); stroke-width: 1.5; cursor: pointer; transition: fill 0.25s ease, stroke 0.25s ease; }
  .sa-zone:hover { fill: color-mix(in srgb, var(--zone) 18%, #fff); }
  .sa-zone.is-on, g.sa-zone.is-on :is(path, rect, circle) { fill: var(--zone); stroke: var(--zone); }
  g.sa-zone > * { transition: fill 0.25s ease, stroke 0.25s ease; }
  .sa-zone--spine rect { fill: var(--c-brand-soft); stroke: var(--c-line-strong); }
  .sa-zone--spine .sa-hit, g.sa-zone--spine.is-on .sa-hit { fill: transparent; stroke: none; }
  .sa-zone--spine.is-on rect:not(.sa-hit) { fill: var(--zone); stroke: #fff; }
  .sa-zone--joints circle { fill: var(--c-brand-soft); }

  .sa-talk { display: grid; gap: 16px; min-width: 0; }
  .sa-steps { display: grid; gap: 10px; min-width: 0; }
  .sa-q p { margin: 0 0 12px; font-size: 1.125rem; font-weight: 500; }
  .sa-chips { display: flex; flex-wrap: wrap; gap: 8px; }
  .sa-modes { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .sa-modes button { display: grid; gap: 2px; justify-items: start; text-align: left; min-height: 60px; padding: 10px 16px; border: 0; border-radius: 18px; background: var(--c-bg); cursor: pointer; transition: background-color 0.2s ease, color 0.2s ease; }
  .sa-modes button:hover:not(:disabled) { background: var(--c-brand-soft); }
  .sa-modes button[aria-checked='true'] { background: var(--zone); color: #fff; }
  .sa-modes button:disabled { cursor: not-allowed; opacity: 0.6; }
  .sa-modes__t { font-weight: 700; font-size: 1.25rem; }
  .sa-modes__s { font-size: 0.875rem; }
  .sa-modes button[aria-checked='false'] .sa-modes__s { color: var(--c-muted); }

  .sa-card { display: grid; gap: 12px; padding: clamp(20px, 2.4vw, 32px); border-radius: var(--c-r-card); background: var(--c-surface); box-shadow: inset 0 0 0 2px var(--zone), 0 30px 60px -44px rgba(16, 22, 63, 0.6); }
  .sa-card h3 { font-size: clamp(1.4rem, 1.1rem + 1vw, 2rem); }
  .sa-zone-hint { margin: -6px 0 0; color: var(--c-muted); }
  .sa-facts { display: grid; grid-template-columns: repeat(3, auto); justify-content: start; gap: 8px 32px; margin: 0; }
  .sa-facts dt { font-size: 0.8125rem; color: var(--c-muted); }
  .sa-facts dd { margin: 0; font-weight: 700; display: grid; }
  .sa-demo { font-size: 0.75rem; font-weight: 500; color: var(--c-muted); }
  .sa-when { margin: 0; font-size: 0.9375rem; line-height: 1.5; max-width: 64ch; }
  .sa-list { list-style: none; }
  .sa-list li { display: flex; justify-content: space-between; gap: 16px; padding: 10px 0; border-top: 1px dashed var(--c-line-strong); font-size: 0.9375rem; }
  .sa-list b { white-space: nowrap; }
  .sa-actions { display: flex; flex-wrap: wrap; gap: 10px; }

  .sa-compare { border-radius: var(--c-r-card); background: var(--c-surface); padding: 4px 20px; }
  .sa-compare summary { min-height: 56px; display: flex; align-items: center; font-weight: 600; cursor: pointer; }
  .sa-compare table { width: 100%; border-collapse: collapse; font-size: 0.9375rem; margin-bottom: 12px; table-layout: fixed; }
  .sa-compare th, .sa-compare td { overflow-wrap: anywhere; hyphens: auto; }
  .sa-compare thead th { text-align: left; font-size: 1.0625rem; padding: 8px 10px; border-bottom: 2px solid var(--c-ink); }
  .sa-compare thead td { border-bottom: 2px solid var(--c-ink); }
  .sa-compare tbody th { text-align: left; font-weight: 600; padding: 10px; color: var(--c-muted); width: 28%; }
  .sa-compare tbody td { padding: 10px; }
  .sa-compare tbody tr + tr > * { border-top: 1px solid var(--c-line); }
  .sa-compare p { font-size: 0.9375rem; color: var(--c-muted); }

  @media (max-width: 760px) {
    .sa { grid-template-columns: 1fr; }
    .sa-figure-wrap { position: static; width: 150px; margin-inline: auto; padding: 14px 12px; border-radius: 80px 80px 28px 28px; }
    .sa-talk :global(.c-says) { grid-template-columns: minmax(0, 1fr); }
    .sa-talk :global(.c-says > .c-orb) { display: none; }
    .sa-facts { grid-template-columns: 1fr 1fr; }
    .sa-compare { padding: 4px 14px; }
    .sa-compare table { font-size: 0.875rem; hyphens: auto; }
    .sa-compare tbody th, .sa-compare tbody td, .sa-compare thead th { padding: 8px 6px; }
  }
  @media (prefers-reduced-motion: reduce) { .sa-zone, g.sa-zone > *, .sa-modes button { transition: none; } }
</style>
