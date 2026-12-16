<script lang="ts">
  // MRI / CT by body area: two lists (blue MRI, orange CT) around one anatomical model.
  // A scanner window travels over the model to the chosen area and shows it as a scan.
  // Prices come from the clinic's price list; durations and indications are general. No free time is shown: that needs the clinic's schedule.
  import type { ScanZone } from '../lib/featured';
  let { zones, moreHref, bookHref, imgBase, eager = false }: { zones: ScanZone[]; moreHref: string; bookHref: string; imgBase: string; eager?: boolean } = $props();

  type Mode = 'mri' | 'ct';
  const MODES: Mode[] = ['mri', 'ct'];
  const NAME = { mri: 'МРТ', ct: 'КТ' };
  const SUB = { mri: 'Мягкие ткани, без облучения', ct: 'Кости и лёгкие, быстро' };
  const DURATION = { mri: '20–40 минут', ct: '5–15 минут' };
  // Scanner window per area, in percent of the picture: left, top, right, bottom.
  const BOX: Record<string, [number, number, number, number]> = {
    head: [39, 0.5, 61, 13.6], neck: [40, 10.5, 60, 20.5], spine: [42.5, 12, 57.5, 51], chest: [34.5, 17, 65.5, 31.5],
    abdomen: [37, 27.5, 63, 45.5], pelvis: [34.5, 40, 65.5, 52.5], joints: [35, 62.5, 65, 73], limbs: [14, 34, 34.5, 57.5],
  };
  const DOT: Record<string, [number, number]> = { head: [50, 5], neck: [50, 15.5], spine: [50, 23], chest: [41.5, 24], abdomen: [44, 31.5], pelvis: [40, 44], joints: [41.5, 66.8], limbs: [26, 41] };

  let mode = $state<Mode>('mri');
  let zoneId = $state('head');
  let lists = $derived({ mri: zones.filter((z) => z.mri.length), ct: zones.filter((z) => z.ct.length) });
  let box = $derived(BOX[zoneId] ?? BOX.head);
  const inset = (b: [number, number, number, number], d = 0) => `inset(${b[1] - d * 0.667}% ${100 - b[2] - d}% ${100 - b[3] - d * 0.667}% ${b[0] - d}% round 14px)`;
  const rub = (n: number) => n.toLocaleString('ru-RU') + ' ₽'; // toLocaleString: the WordPress copy of this card (PHP) knows it
  const from = (z: ScanZone, m: Mode) => Math.min(...z[m].map((s) => s.price));
  const book = (z: ScanZone, m: Mode) => `${bookHref}?service=${encodeURIComponent(`${NAME[m]}: ${z.title.toLowerCase()}`)}#callback`;

  function pick(id: string, m: Mode) { mode = m; zoneId = id; }
  function setMode(m: Mode) { mode = m; if (!lists[m].some((z) => z.id === zoneId)) zoneId = lists[m][0].id; }
  function tap(id: string) { const z = zones.find((x) => x.id === id)!; pick(id, z[mode].length ? mode : mode === 'mri' ? 'ct' : 'mri'); }
</script>

<div class="bs" data-mode={mode}>
  <div class="bs-modes" role="group" aria-label="Вид исследования">
    {#each MODES as m}<button type="button" aria-pressed={mode === m} data-m={m} onclick={() => setMode(m)}><b>{NAME[m]}</b><span>{SUB[m]}</span></button>{/each}
  </div>

  {#each MODES as m}
    <section class="bs-list bs-list--{m}" class:is-off={mode !== m} aria-labelledby={`bs-${m}`}>
      <header><h3 id={`bs-${m}`}>{NAME[m]}</h3><p>{SUB[m]}</p></header>
      <ul>
        {#each lists[m] as z (z.id)}
          {@const open = mode === m && zoneId === z.id}
          <li class="bs-item" class:is-open={open}>
            <button type="button" class="bs-row" aria-expanded={open} aria-controls={`bs-${m}-${z.id}`} onclick={() => pick(z.id, m)}>
              <span class="bs-row__t">{z.title}</span>
              <span class="bs-row__p c-num">от {rub(from(z, m))}</span>
              <span class="bs-row__h">{z.hint}</span>
            </button>
            {#if open}
              <div class="bs-more" id={`bs-${m}-${z.id}`}>
                <p class="bs-when">{m === 'mri' ? z.mriWhen : z.ctWhen}</p>
                <ul class="bs-prices">{#each z[m] as s}<li><span>{s.name}</span><b class="c-num">{rub(s.price)}</b></li>{/each}</ul>
                <p class="bs-time">Длительность <b>{DURATION[m]}</b></p>
                <div class="bs-act">
                  <a class="c-btn c-btn--primary" href={book(z, m)}>Записаться<span class="c-sr"> на {NAME[m]}: {z.title.toLowerCase()}</span></a>
                  <a class="c-btn c-btn--line" href={moreHref}>Подробнее<span class="c-sr"> о подготовке и ценах</span></a>
                </div>
              </div>
            {/if}
          </li>
        {/each}
      </ul>
    </section>
  {/each}

  <!-- The model is a pointer shortcut; the lists are the accessible control. -->
  <div class="bs-fig" aria-hidden="true">
    <div class="bs-pic">
      <img src={`${imgBase}/body.webp`} width="800" height="1200" alt="" loading={eager ? 'eager' : 'lazy'} fetchpriority={eager ? 'high' : undefined} decoding="async" />
      <span class="bs-frame" style:clip-path={inset(box, 0.7)}></span>
      <span class="bs-scan" style:clip-path={inset(box)}>
        <img class="bs-scan__mri" src={`${imgBase}/body-mri.webp`} width="800" height="1200" alt="" loading="lazy" decoding="async" />
        <img class="bs-scan__ct" src={`${imgBase}/body-ct.webp`} width="800" height="1200" alt="" loading="lazy" decoding="async" />
      </span>
      {#each zones as z (z.id)}
        {#if DOT[z.id]}<button type="button" tabindex="-1" class="bs-dot" class:is-on={zoneId === z.id} style:left={`${DOT[z.id][0]}%`} style:top={`${DOT[z.id][1]}%`} onclick={() => tap(z.id)} title={z.title}></button>{/if}
      {/each}
    </div>
  </div>
</div>

<style>
  .bs { --zone: var(--c-brand); --zone-soft: var(--c-brand-soft); display: grid; grid-template-columns: minmax(0, 1fr) minmax(300px, 1.05fr) minmax(0, 1fr); grid-template-areas: 'mri fig ct'; gap: 0 clamp(8px, 1.6vw, 24px); align-items: start; }
  .bs[data-mode='ct'] { --zone: var(--c-accent); --zone-soft: var(--c-accent-soft); }
  .bs-modes { display: none; }

  .bs-fig { grid-area: fig; position: sticky; top: calc(var(--c-header-h) + 16px); }
  .bs-pic { position: relative; max-width: min(100%, calc((100dvh - var(--c-header-h) - 48px) / 1.5)); min-width: 280px; margin-inline: auto; }
  .bs-pic img { width: 100%; height: auto; }
  /* The picture's own backdrop melts into the page. */
  .bs-frame, .bs-scan { position: absolute; inset: 0; pointer-events: none; }
  .bs-frame { background: var(--zone); }
  .bs-scan { background: #050b33; }
  .bs-scan img { position: absolute; inset: 0; transition: opacity 0.2s ease-out; }
  .bs[data-mode='mri'] .bs-scan__ct, .bs[data-mode='ct'] .bs-scan__mri { opacity: 0; }
  .bs-dot { position: absolute; width: 44px; height: 44px; margin: -22px 0 0 -22px; padding: 0; border: 0; background: none; cursor: pointer; }
  .bs-dot::after { content: ''; position: absolute; inset: 15px; border-radius: 50%; background: var(--zone); box-shadow: 0 0 0 3px #fff, 0 2px 8px 2px rgba(13, 19, 51, 0.35); transition: opacity 0.15s ease-out, transform 0.15s ease-out; }
  .bs-dot.is-on::after { opacity: 0; }
  @media (hover: hover) { .bs-dot:hover::after { transform: scale(1.25); } }
  @media (prefers-reduced-motion: no-preference) { .bs-frame, .bs-scan { transition: clip-path 0.55s var(--c-ease), background-color 0.2s ease-out; } }

  .bs-list--mri { grid-area: mri; --zone: var(--c-brand); --ink: var(--c-brand); }
  .bs-list--ct { grid-area: ct; --zone: var(--c-accent); --ink: var(--c-accent-ink); }
  .bs-list header { display: flex; align-items: baseline; gap: 10px; padding: 0 16px 12px; }
  .bs-list h3 { color: var(--ink); font-size: 1.5rem; }
  .bs-list header p { margin: 0; color: var(--c-muted); font-size: 0.875rem; }
  .bs-list > ul { list-style: none; display: grid; gap: 8px; }
  .bs-item { border-radius: 16px; background: var(--c-surface); box-shadow: 0 1px 2px rgba(13, 19, 51, 0.05); transition: box-shadow 0.2s ease-out; }
  .bs-item.is-open { box-shadow: inset 0 0 0 2px var(--zone), var(--c-shadow); }
  .bs-row { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 0 12px; align-items: baseline; width: 100%; min-height: 60px; padding: 10px 16px; border: 0; border-radius: 16px; background: none; text-align: start; cursor: pointer; }
  .bs-row__t { font-weight: 600; font-size: 1.0625rem; }
  .bs-row__p { font-size: 0.9375rem; font-weight: 600; white-space: nowrap; }
  .bs-row__h { grid-column: 1 / -1; color: var(--c-muted); font-size: 0.875rem; line-height: 1.35; }
  .bs-item.is-open .bs-row__t { color: var(--ink); }
  @media (hover: hover) { .bs-item:not(.is-open):hover { box-shadow: inset 0 0 0 1.5px var(--zone); } }
  .bs-row:focus-visible { outline-offset: -2px; }
  .bs-more { display: grid; gap: 12px; padding: 2px 16px 16px; }
  .bs-when { margin: 0; font-size: 0.9375rem; line-height: 1.5; }
  .bs-prices { list-style: none; border-top: 1px solid var(--c-line); }
  .bs-prices li { display: flex; justify-content: space-between; gap: 16px; padding: 8px 0; border-bottom: 1px solid var(--c-line); font-size: 0.9375rem; line-height: 1.4; }
  .bs-prices b { white-space: nowrap; font-weight: 600; }
  .bs-time { margin: 0; font-size: 0.9375rem; color: var(--c-muted); }
  .bs-time b { color: var(--c-ink); font-weight: 600; }
  .bs-act { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .bs-act .c-btn { padding-inline: 8px; }
  @media (prefers-reduced-motion: no-preference) { .bs-more { animation: bs-in 0.25s ease-out; } }
  @keyframes bs-in { from { opacity: 0; transform: translateY(-6px); } }

  /* Tablets and phones: choose MRI or CT first, then one list; the model stays next to it or above it. */
  @media (max-width: 1100px) {
    .bs { grid-template-columns: minmax(0, 1fr) minmax(260px, 0.8fr); grid-template-areas: 'modes modes' 'list fig'; gap: 16px 24px; }
    .bs-modes { grid-area: modes; display: grid; grid-template-columns: 1fr 1fr; gap: 4px; padding: 4px; border-radius: 16px; background: var(--c-surface); }
    .bs-modes button { display: grid; gap: 1px; justify-items: center; min-height: 56px; padding: 8px; border: 0; border-radius: 12px; background: none; cursor: pointer; transition: background-color 0.15s ease-out, color 0.15s ease-out; }
    .bs-modes b { font-size: 1.125rem; font-weight: 600; line-height: 1.2; }
    .bs-modes span { font-size: 0.8125rem; line-height: 1.25; color: var(--c-muted); }
    .bs-modes button[aria-pressed='true'] { background: var(--c-brand); color: #fff; }
    .bs-modes button[data-m='ct'][aria-pressed='true'] { background: var(--c-accent-ink); }
    .bs-modes button[aria-pressed='true'] span { color: #fff; }
    .bs-list { grid-area: list; }
    .bs-list.is-off, .bs-list header { display: none; }
  }
  @media (max-width: 700px) {
    .bs { grid-template-columns: minmax(0, 1fr); grid-template-areas: 'modes' 'fig' 'list'; }
    .bs-fig { position: static; }
    /* The legs are cropped a little so the list starts on the first screen. */
    .bs-pic { width: 250px; max-width: 100%; min-width: 0; }
    .bs-act { grid-template-columns: 1fr; }
  }
  @media (max-width: 1280px) and (min-width: 1101px) { .bs-act { grid-template-columns: 1fr; } }
</style>
