<script lang="ts">
  // Stories: a row of round covers and a full-screen viewer, as in the client's reference video.
  // Nothing plays or advances by itself. Groups are a native scroll-snap track (swipe), slides change by tap, buttons or arrow keys.
  // A slide can later carry a `video` instead of a picture: the clinic has no recordings yet.
  import { onMount, tick } from 'svelte';
  export interface Slide { kind: 'photo' | 'doctor' | 'prices'; img?: string | null; bg?: string; pos?: string; title: string; text?: string; facts?: [string, string][]; items?: { name: string; price: string }[]; cta: string; href: string; cta2?: string; href2?: string }
  export interface Story { id: string; title: string; cover: string; slides: Slide[] }
  let { stories }: { stories: Story[] } = $props();

  let dlg: HTMLDialogElement;
  let track: HTMLElement;
  let open = $state(false);  // follows dlg.open: the close event is late on a slow phone and must not empty a story opened again
  let g = $state(0);
  // svelte-ignore state_referenced_locally
  let at = $state(stories.map(() => 0));
  let seen = $state<string[]>([]);
  const KEY = 'ilab-stories-seen';

  onMount(() => { try { seen = JSON.parse(localStorage.getItem(KEY) ?? '[]'); } catch { /* private mode */ } });
  function markSeen(i: number) {
    const id = stories[i].id;
    if (seen.includes(id)) return;
    seen = [...seen, id];
    try { localStorage.setItem(KEY, JSON.stringify(seen)); } catch { /* private mode */ }
  }

  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  function go(i: number, smooth = true) {
    const el = track?.children[i] as HTMLElement | undefined;
    if (!el) return;
    track.scrollTo({ left: el.offsetLeft - (track.clientWidth - el.clientWidth) / 2, behavior: smooth && !calm() ? 'smooth' : 'instant' });
  }
  async function show(i: number) {
    at[i] = 0; g = i; open = true;
    dlg.showModal();
    await tick();
    go(i, false);
    markSeen(i);
  }
  function next() { if (at[g] < stories[g].slides.length - 1) at[g]++; else if (g < stories.length - 1) go(g + 1); else dlg.close(); }
  function prev() { if (at[g] > 0) at[g]--; else if (g > 0) go(g - 1); }
  let raf = 0;
  function onscroll() {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      const mid = track.scrollLeft + track.clientWidth / 2;
      const i = [...track.children].findIndex((c) => { const el = c as HTMLElement; return mid >= el.offsetLeft && mid < el.offsetLeft + el.offsetWidth; });
      if (i >= 0 && i !== g) { g = i; markSeen(i); }
    });
  }
  function onkeydown(e: KeyboardEvent) {
    if (e.key === 'ArrowRight') { e.preventDefault(); next(); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); prev(); }
  }
  // Ring split into as many arcs as there are slides.
  const C = 2 * Math.PI * 47;
  const dash = (n: number) => (n === 1 ? `${C} 0` : `${C / n - 9} 9`);
</script>

<ul class="st" aria-label="Истории клиники">
  {#each stories as s, i (s.id)}
    <li>
      <button type="button" class="st-b" class:is-seen={seen.includes(s.id)} onclick={() => show(i)} aria-haspopup="dialog">
        <span class="st-c">
          <svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="47" stroke-dasharray={dash(s.slides.length)} /></svg>
          <img src={s.cover} width="144" height="144" alt="" />
        </span>
        <span class="st-t">{s.title}</span>
      </button>
    </li>
  {/each}
</ul>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<dialog class="sv" bind:this={dlg} aria-label="Истории клиники" {onkeydown} onclose={() => (open = dlg.open)} onclick={(e) => { if (e.target === dlg || e.target === track) dlg.close(); }}>
  {#if open}
    <div class="sv-track" bind:this={track} {onscroll}>
      {#each stories as s, i (s.id)}
        {@const sl = s.slides[at[i]]}
        {@const bg = sl.kind === 'photo' ? sl.img : sl.kind === 'prices' ? (sl.bg ?? s.slides.find((x) => x.kind === 'photo')?.img) : null}
        <section class="sv-card" class:is-cur={i === g} inert={i !== g} aria-label={s.title} data-kind={sl.kind}>
          {#if bg}<img class="sv-bg" src={bg} alt="" style:object-position={sl.pos ?? '50% 50%'} />{/if}
          {#if sl.kind === 'doctor'}<div class="sv-doc">{#if sl.img}<img src={sl.img} alt="" />{/if}</div>{/if}
          <header class="sv-top">
            <div class="sv-prog" aria-hidden="true">{#each s.slides as _, k}<i class:is-on={k <= at[i]}></i>{/each}</div>
            <p><img src={s.cover} width="32" height="32" alt="" />{s.title}<span class="c-sr">, {at[i] + 1} из {s.slides.length}</span></p>
          </header>
          <button type="button" class="sv-zone sv-zone--prev" tabindex="-1" aria-hidden="true" onclick={prev}></button>
          <button type="button" class="sv-zone sv-zone--next" tabindex="-1" aria-hidden="true" onclick={next}></button>
          <div class="sv-panel" aria-live="polite">
            <h2>{sl.title}</h2>
            {#if sl.text}<p>{sl.text}</p>{/if}
            {#if sl.items}<ul class="sv-prices">{#each sl.items as it}<li><span>{it.name}</span><b class="c-num">{it.price}</b></li>{/each}</ul>{/if}
            {#if sl.facts}<dl>{#each sl.facts as [k, v]}<div><dt>{k}</dt><dd>{v}</dd></div>{/each}</dl>{/if}
            <div class="sv-act">
              <a class="c-btn c-btn--primary" href={sl.href}>{sl.cta}</a>
              {#if sl.cta2}<a class="c-btn c-btn--soft" href={sl.href2}>{sl.cta2}</a>{/if}
            </div>
          </div>
        </section>
      {/each}
    </div>
    <button type="button" class="sv-nav sv-nav--prev" onclick={prev} disabled={g === 0 && at[0] === 0} aria-label="Предыдущая история"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14.5 6-6 6 6 6" /></svg></button>
    <button type="button" class="sv-nav sv-nav--next" onclick={next} aria-label="Следующая история"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9.5 6 6 6-6 6" /></svg></button>
  {/if}
  <button type="button" class="sv-x" onclick={() => dlg.close()} aria-label="Закрыть истории"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg></button>
</dialog>

<style>
  .st { list-style: none; display: flex; gap: clamp(4px, 0.8vw, 12px); margin-inline: calc(-1 * var(--c-gutter)); padding: 4px var(--c-gutter) !important; overflow-x: auto; scrollbar-width: none; scroll-padding-inline: var(--c-gutter); }
  .st::-webkit-scrollbar { display: none; }
  .st li { flex: none; }
  .st-b { display: grid; justify-items: center; gap: 8px; width: 112px; padding: 0; border: 0; background: none; cursor: pointer; }
  .st-b:focus-visible { outline-offset: 2px; border-radius: 16px; }
  .st-c { position: relative; display: block; width: 76px; height: 76px; padding: 6px; }
  .st-c svg { position: absolute; inset: 0; width: 100%; height: 100%; transform: rotate(-86deg); }
  .st-c circle { fill: none; stroke: var(--c-brand); stroke-width: 4; stroke-linecap: round; }
  .st-b.is-seen circle { stroke: #b9c1d8; }
  .st-c img { width: 100%; height: 100%; border-radius: 50%; object-fit: cover; background: var(--c-brand-soft); }
  .st-t { font-size: 0.875rem; font-weight: 500; line-height: 1.25; text-align: center; }
  .st-b:active .st-c { transform: scale(0.96); }
  .st-c { transition: transform 0.15s ease-out; }
  @media (hover: hover) { .st-b:hover .st-t { color: var(--c-brand); } }
  @media (max-width: 760px) { .st-b { width: 110px; } .st-c { width: 68px; height: 68px; } .st-t { font-size: 0.8125rem; } }

  :global(html:has(dialog.sv[open])) { overflow: hidden; scrollbar-gutter: stable; }
  .sv { width: 100%; max-width: none; height: 100dvh; max-height: none; margin: 0; padding: 0; border: 0; background: transparent; overflow: hidden; color: var(--c-ink); }
  .sv::backdrop { background: rgba(6, 11, 42, 0.95); }
  .sv :focus-visible { outline-color: #8fb0ff; }
  .sv-track { --w: min(400px, 100vw - 24px); display: flex; align-items: center; gap: 24px; height: 100%; padding-inline: calc(50% - var(--w) / 2); overflow-x: auto; scroll-snap-type: x mandatory; overscroll-behavior: contain; scrollbar-width: none; }
  .sv-track::-webkit-scrollbar { display: none; }
  .sv-card { position: relative; flex: none; width: var(--w); height: min(100dvh - 48px, 720px); scroll-snap-align: center; scroll-snap-stop: always; display: flex; flex-direction: column; justify-content: flex-end; overflow: hidden; border-radius: var(--c-r-card); background: linear-gradient(180deg, #12206e, #0a1247 60%); }
  .sv-card::after { content: ''; position: absolute; inset: 0; background: rgba(6, 11, 42, 0.66); pointer-events: none; }
  .sv-card.is-cur::after { opacity: 0; }
  .sv-bg { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .sv-doc { position: absolute; inset: 72px 0 236px; display: grid; place-items: center; }
  .sv-doc img { width: min(64%, 250px); aspect-ratio: 5 / 6; object-fit: cover; object-position: 50% 10%; border-radius: 20px; }
  .sv-top { position: absolute; inset: 0 0 auto; padding: 12px 60px 28px 12px; background: linear-gradient(180deg, rgba(6, 11, 42, 0.72), transparent); color: #fff; pointer-events: none; }
  .sv-prog { display: flex; gap: 4px; margin-right: -48px; }
  .sv-prog i { flex: 1; height: 3px; border-radius: 3px; background: rgba(255, 255, 255, 0.38); }
  .sv-prog i.is-on { background: #fff; }
  .sv-top p { display: flex; align-items: center; gap: 8px; margin: 12px 0 0; font-weight: 600; font-size: 0.9375rem; }
  .sv-top img { width: 32px; height: 32px; border-radius: 50%; object-fit: cover; background: #fff; }
  .sv-zone { position: absolute; top: 72px; bottom: 0; border: 0; padding: 0; background: none; cursor: pointer; }
  .sv-zone--prev { left: 0; width: 34%; }
  .sv-zone--next { right: 0; width: 66%; }
  .sv-panel { position: relative; display: grid; gap: 10px; margin: 8px; padding: 18px; border-radius: 16px; background: var(--c-surface); max-height: calc(100% - 120px); overflow-y: auto; overscroll-behavior: contain; }
  .sv-panel h2 { font-size: 1.3125rem; line-height: 1.22; }
  .sv-panel p { margin: 0; color: var(--c-muted); font-size: 0.9687rem; line-height: 1.45; }
  .sv-prices { list-style: none; }
  .sv-prices li { display: flex; justify-content: space-between; gap: 16px; padding: 9px 0; border-bottom: 1px solid var(--c-line); font-size: 0.9375rem; line-height: 1.35; }
  .sv-prices b { white-space: nowrap; font-weight: 600; }
  .sv-panel dl { display: flex; flex-wrap: wrap; gap: 8px 28px; margin: 0; }
  .sv-panel dt { font-size: 0.8125rem; color: var(--c-muted); }
  .sv-panel dd { margin: 0; font-weight: 600; font-variant-numeric: tabular-nums; }
  .sv-act { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: 8px; margin-top: 4px; }
  .sv-act .c-btn { padding-inline: 10px; white-space: normal; text-align: center; }
  .sv-x, .sv-nav { position: fixed; display: grid; place-items: center; width: 48px; height: 48px; padding: 0; border: 0; border-radius: 50%; background: rgba(255, 255, 255, 0.16); color: #fff; cursor: pointer; transition: background-color 0.15s ease-out; }
  .sv-x svg, .sv-nav svg { width: 24px; height: 24px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
  .sv-x { top: 24px; right: 24px; }
  .sv-nav { top: 50%; margin-top: -24px; }
  .sv-nav--prev { left: calc(50% - 272px); }
  .sv-nav--next { right: calc(50% - 272px); }
  .sv-nav:disabled { opacity: 0.3; cursor: default; }
  @media (hover: hover) { .sv-x:hover, .sv-nav:not(:disabled):hover { background: rgba(255, 255, 255, 0.3); } }
  @media (max-width: 640px) {
    .sv-track { --w: calc(100vw - 16px); gap: 8px; }
    .sv-card { height: calc(100dvh - 16px - env(safe-area-inset-top) - env(safe-area-inset-bottom)); border-radius: 20px; }
    .sv-panel { border-radius: 14px; }
    .sv-x { top: calc(26px + env(safe-area-inset-top)); right: 14px; width: 44px; height: 44px; background: rgba(6, 11, 42, 0.5); }
    /* The taps on the picture do the same; the buttons stay for screen readers and switch control. */
    .sv-nav:not(:focus-visible) { width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
    .sv-nav--prev { left: 16px; } .sv-nav--next { right: 16px; }
  }
  @media (max-height: 560px) { .sv-doc { display: none; } .sv-card { height: calc(100dvh - 16px); } }
  @media (prefers-reduced-motion: no-preference) {
    .sv-card::after { transition: opacity 0.2s ease-out; }
    .sv, .sv::backdrop { transition: opacity 0.2s ease-out, display 0.2s allow-discrete, overlay 0.2s allow-discrete; opacity: 0; }
    .sv[open], .sv[open]::backdrop { opacity: 1; }
    @starting-style { .sv[open], .sv[open]::backdrop { opacity: 0; } }
  }
</style>
