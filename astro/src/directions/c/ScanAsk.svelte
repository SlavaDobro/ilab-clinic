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
  // Front-view body silhouette (without the head), viewBox 0 0 200 440.
  const BODY = 'M91 62 L91 78 Q72 84 58 92 Q45 99 43 116 L36 186 Q32 220 29 248 Q26 268 32 276 Q40 281 43 268 L50 200 L56 142 Q59 162 58 182 Q56 218 60 250 Q57 288 64 318 L67 420 Q67 432 79 432 L91 432 Q97 432 97 421 L99 322 L101 322 L103 421 Q103 432 109 432 L121 432 Q133 432 133 420 L136 318 Q143 288 140 250 Q144 218 142 182 Q141 162 144 142 L150 200 L157 268 Q160 281 168 276 Q174 268 171 248 Q168 220 164 186 L157 116 Q155 99 142 92 Q128 84 109 78 L109 62 Z';
</script>

<div class="sa" class:is-ct={mode === 'ct'}>
  <div class="sa-figure-wrap">
    <!-- Pointer shortcut; the chips next to it are the accessible control. -->
    <!-- One smooth silhouette; zones are regions clipped to it, so highlights follow the body's outline. -->
    <svg class="sa-figure" viewBox="0 0 200 440" aria-hidden="true" focusable="false">
      <defs>
        <clipPath id="sa-body-clip">
          <ellipse cx="100" cy="38" rx="24" ry="29" />
          <path d={BODY} />
        </clipPath>
      </defs>
      <ellipse class="sa-base" cx="100" cy="38" rx="24" ry="29" />
      <path class="sa-base" d={BODY} />
      <g clip-path="url(#sa-body-clip)">
        <g class="sa-zone" class:is-on={on('limbs')} onclick={() => choose('limbs')} role="presentation">
          <rect x="0" y="96" width="55" height="200" /><rect x="145" y="96" width="55" height="200" /><rect x="0" y="320" width="200" height="120" />
        </g>
        <ellipse class="sa-zone" class:is-on={on('head')} onclick={() => choose('head')} role="presentation" cx="100" cy="38" rx="24" ry="29" />
        <rect class="sa-zone" class:is-on={on('neck')} onclick={() => choose('neck')} role="presentation" x="80" y="66" width="40" height="22" />
        <rect class="sa-zone" class:is-on={on('chest')} onclick={() => choose('chest')} role="presentation" x="55" y="88" width="90" height="98" />
        <rect class="sa-zone" class:is-on={on('abdomen')} onclick={() => choose('abdomen')} role="presentation" x="55" y="188" width="90" height="62" />
        <rect class="sa-zone" class:is-on={on('pelvis')} onclick={() => choose('pelvis')} role="presentation" x="55" y="252" width="90" height="66" />
      </g>
      <g class="sa-seams" aria-hidden="true">
        <path d="M58 187 H142 M60 251 H140 M66 319 H134" />
      </g>
      <ellipse class="sa-outline" cx="100" cy="38" rx="24" ry="29" />
      <path class="sa-outline" d={BODY} />
      <g class="sa-zone sa-zone--spine" class:is-on={on('spine')} onclick={() => choose('spine')} role="presentation">
        <rect x="93" y="74" width="14" height="236" rx="7" class="sa-hit" />
        {#each Array.from({ length: 17 }, (_, i) => i) as i}<rect x="96" y={78 + i * 13.6} width="8" height="9" rx="3" />{/each}
      </g>
      <g class="sa-zone sa-zone--joints" class:is-on={on('joints')} onclick={() => choose('joints')} role="presentation">
        <circle cx="53" cy="104" r="8" /><circle cx="147" cy="104" r="8" />
        <circle cx="41" cy="194" r="7" /><circle cx="159" cy="194" r="7" />
        <circle cx="80" cy="304" r="8" /><circle cx="120" cy="304" r="8" />
        <circle cx="82" cy="372" r="8" /><circle cx="118" cy="372" r="8" />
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
  .sa-base { fill: #fff; }
  .sa-outline { fill: none; stroke: color-mix(in srgb, var(--c-brand) 30%, #fff); stroke-width: 1.5; stroke-linejoin: round; pointer-events: none; }
  .sa-seams path { fill: none; stroke: var(--c-line); stroke-width: 1; stroke-dasharray: 3 4; pointer-events: none; }
  .sa-zone { fill: transparent; cursor: pointer; transition: fill 0.25s ease, stroke 0.25s ease; }
  .sa-zone:hover, g.sa-zone:hover > * { fill: color-mix(in srgb, var(--zone) 16%, transparent); }
  .sa-zone.is-on, g.sa-zone.is-on > * { fill: color-mix(in srgb, var(--zone) 88%, transparent); }
  g.sa-zone > * { transition: fill 0.25s ease, stroke 0.25s ease; }
  .sa-zone--spine rect { fill: var(--c-brand-soft); stroke: color-mix(in srgb, var(--c-brand) 25%, #fff); stroke-width: 1; }
  .sa-zone--spine .sa-hit, g.sa-zone--spine:hover .sa-hit, g.sa-zone--spine.is-on .sa-hit { fill: transparent; stroke: none; }
  g.sa-zone--spine.is-on rect:not(.sa-hit) { fill: var(--zone); stroke: #fff; }
  .sa-zone--joints circle { fill: var(--c-brand-soft); stroke: color-mix(in srgb, var(--c-brand) 25%, #fff); stroke-width: 1; }
  g.sa-zone--joints.is-on circle { fill: var(--zone); stroke: #fff; stroke-width: 2; }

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
