<script lang="ts">
  // «До и после»: one big comparison with a draggable border and a list of cases.
  // Pictures hold «до» on the left half and «после» on the right half (public/ba/*.webp). They are illustrations, and the caption says so.
  export interface Case { file: string; src?: string; title: string; dept?: string; deptHref?: string; bookHref: string | null }
  let { cases, base }: { cases: Case[]; base: string } = $props();
  let i = $state(0);
  let v = $state(50);
  let c = $derived(cases[i]);
  const src = (x: Case) => x.src || `${base}/ba/${x.file}.webp`; // src: a picture chosen in the WordPress admin
  function pick(k: number) { i = k; v = 50; }
</script>

<div class="ba" class:ba--one={cases.length < 2}>
  {#if cases.length > 1}
    <ul class="ba-list" aria-label="Примеры">
      {#each cases as x, k (x.file)}
        <li><button type="button" aria-pressed={k === i} onclick={() => pick(k)}><span class="ba-th"><img src={src(x)} alt="" loading="lazy" width="120" height="75" /></span><span>{x.title}</span></button></li>
      {/each}
    </ul>
  {/if}
  <div class="ba-view" style:--v={`${v}%`}>
    {#key c.file}
      <img class="ba-img ba-img--after" src={src(c)} alt={`${c.title}: после, иллюстрация`} loading="lazy" width="1200" height="750" />
      <span class="ba-clip"><img class="ba-img" src={src(c)} alt={`${c.title}: до, иллюстрация`} loading="lazy" width="1200" height="750" /></span>
    {/key}
    <span class="ba-tag ba-tag--b" aria-hidden="true">До</span><span class="ba-tag ba-tag--a" aria-hidden="true">После</span>
    <span class="ba-line" aria-hidden="true"><i><svg viewBox="0 0 24 24"><path d="m9 7-5 5 5 5M15 7l5 5-5 5" /></svg></i></span>
    <input type="range" min="0" max="100" step="1" bind:value={v} aria-label={`Граница между «до» и «после»: ${c.title}`} aria-valuetext={`Видно ${v}% снимка «до»`} />
  </div>
  <div class="ba-info">
    <h3 class="c-h3">{c.title}</h3>
    {#if c.dept}<p><a href={c.deptHref}>{c.dept}</a></p>{/if}
    <p class="c-muted">Подойдёт ли процедура вам и какой результат возможен, врач скажет на консультации.</p>
    <p class="c-note">Это иллюстрация, а не фото пациента клиники.</p>
    {#if c.bookHref}<a class="c-btn c-btn--primary" href={c.bookHref}>Записаться на консультацию</a>{/if}
  </div>
</div>

<style>
  .ba { display: grid; grid-template-columns: minmax(220px, 1fr) minmax(0, 1.5fr) minmax(220px, 1fr); gap: 16px; align-items: stretch; }
  .ba--one { grid-template-columns: minmax(0, 1.2fr) minmax(220px, 1fr); }
  .ba-list { list-style: none; display: grid; align-content: start; gap: 6px; padding: 8px !important; border-radius: var(--c-r-card); background: var(--c-surface); }
  .ba-list button { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 56px; padding: 6px 12px 6px 6px; border: 0; border-radius: 12px; background: none; text-align: start; font-weight: 500; font-size: 0.9687rem; line-height: 1.3; cursor: pointer; transition: background-color 0.15s ease-out; }
  .ba-list button[aria-pressed='true'] { background: var(--c-brand-soft); color: var(--c-brand); font-weight: 600; }
  @media (hover: hover) { .ba-list button:hover { background: var(--c-bg); } .ba-list button[aria-pressed='true']:hover { background: var(--c-brand-soft); } }
  .ba-th { flex: none; width: 72px; height: 45px; overflow: hidden; border-radius: 8px; }
  .ba-th img { width: 100%; height: 100%; object-fit: cover; }
  .ba-view { position: relative; overflow: hidden; aspect-ratio: 1 / 1; border-radius: var(--c-r-card); background: var(--c-brand-soft); touch-action: pan-y; }
  .ba-img { position: absolute; top: 0; left: 0; width: 200%; max-width: none !important; height: 100% !important; object-fit: cover; }
  .ba-img--after { left: -100%; }
  .ba-clip { position: absolute; inset: 0; clip-path: inset(0 calc(100% - var(--v)) 0 0); }
  .ba-tag { position: absolute; top: 12px; padding: 5px 12px; border-radius: 8px; background: rgba(7, 12, 48, 0.72); color: #fff; font-size: 0.875rem; font-weight: 600; }
  .ba-tag--b { left: 12px; } .ba-tag--a { right: 12px; }
  .ba-line { position: absolute; inset-block: 0; left: var(--v); width: 2px; margin-left: -1px; background: #fff; box-shadow: 0 0 0 1px rgba(7, 12, 48, 0.16); }
  .ba-line i { position: absolute; top: 50%; left: 50%; display: grid; place-items: center; width: 48px; height: 48px; margin: -24px; border-radius: 50%; background: #fff; color: var(--c-brand); box-shadow: 0 4px 16px rgba(7, 12, 48, 0.3); }
  .ba-line svg { width: 24px; height: 24px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
  .ba-view input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: ew-resize; touch-action: pan-y; }
  .ba-view:has(input:focus-visible) { outline: 3px solid var(--c-focus); outline-offset: 3px; }
  .ba-info { display: flex; flex-direction: column; gap: 10px; padding: 24px; border-radius: var(--c-r-card); background: var(--c-surface); }
  .ba-info p { margin: 0; }
  .ba-info .c-note { margin-top: auto; padding-top: 12px; }
  .ba-info .c-btn { white-space: normal; text-align: center; }
  @media (max-width: 1000px) {
    .ba, .ba--one { grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr); }
    .ba-list { grid-column: 1 / -1; display: flex; overflow-x: auto; scrollbar-width: none; }
    .ba-list li { flex: none; } .ba-list button { max-width: 250px; }
  }
  @media (max-width: 640px) {
    .ba, .ba--one { grid-template-columns: minmax(0, 1fr); gap: 12px; }
    .ba-list { grid-row: 2; margin-inline: calc(-1 * var(--c-gutter)); padding-inline: var(--c-gutter) !important; border-radius: 0; background: none; }
    .ba-list button { background: var(--c-surface); }
    .ba-view { grid-row: 1; aspect-ratio: 1 / 1.05; }
    .ba-info { padding: 20px; }
  }
</style>
