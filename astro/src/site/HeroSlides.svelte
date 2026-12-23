<script lang="ts">
  // Home banner: the clinic's directions one after another (src/srcM: photos chosen in the WordPress admin).
  // It turns by itself every 7 seconds. It waits while the pointer or focus is on it, off screen and in a hidden tab, and stops for good
  // once the visitor turns it himself or presses pause. With reduced motion it stands still until «play» is pressed.
  import { onMount } from 'svelte';
  export interface HeroSlide { id: string; tab: string; kicker?: string; title: string; lines?: string[]; text?: string; price?: string; img: string; src?: string; srcM?: string; cta: string; href: string; cta2?: string; href2?: string }
  // h1: the first banner carries the page heading (false when the page has its own).
  let { slides, imgBase, h1 = true }: { slides: HeroSlide[]; imgBase: string; h1?: boolean } = $props();
  const EVERY = 7000;
  let root: HTMLElement;
  let track: HTMLElement;
  let tabs: HTMLElement;
  let cur = $state(0);
  let playing = $state(false);
  let held = $state(false);
  let seen = $state(true);
  let ready = $state(false);

  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  // want: where the last press leads. Quick presses count from it, not from the banner still passing by.
  let want = 0;
  let turn = 0;
  let fading = false;
  let settle: ReturnType<typeof setTimeout>;
  function go(i: number) {
    const n = (i + slides.length) % slides.length;
    const left = n * track.clientWidth;
    const id = ++turn;
    want = n;
    // Neighbours slide; a longer way (last to first, a far tab) is a quick cross-fade instead of a run through every banner.
    if (Math.abs(n - cur) === 1 || calm()) { fading = false; track.scrollTo({ left, behavior: calm() ? 'instant' : 'smooth' }); return; }
    fading = true;
    track.animate({ opacity: [1, 0] }, { duration: 150, easing: 'ease-out' }).finished.then(() => {
      if (id !== turn) return;
      fading = false;
      track.scrollTo({ left, behavior: 'instant' });
      track.animate({ opacity: [0, 1] }, { duration: 250, easing: 'ease-out' });
    }, () => {});
  }
  const pick = (i: number) => { playing = false; go(i); };
  const onscroll = () => {
    cur = Math.round(track.scrollLeft / track.clientWidth);
    clearTimeout(settle);
    settle = setTimeout(() => { if (!fading) want = cur; }, 200);
  };

  onMount(() => {
    playing = !calm();
    ready = true;
    const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; }, { threshold: 0.4 });
    io.observe(root);
    let width = track.clientWidth;
    const ro = new ResizeObserver(() => { if (track.clientWidth !== width) { width = track.clientWidth; track.scrollTo({ left: cur * width, behavior: 'instant' }); } });
    ro.observe(track);
    return () => { clearTimeout(settle); io.disconnect(); ro.disconnect(); };
  });
  $effect(() => {
    const i = cur;
    // Keep the current name in view when the row of names is wider than the banner.
    const b = tabs?.children[i] as HTMLElement | undefined;
    if (b) tabs.scrollTo({ left: b.offsetLeft - (tabs.clientWidth - b.offsetWidth) / 2, behavior: calm() ? 'instant' : 'smooth' });
    if (!playing || held || !seen) return;
    const t = setInterval(() => { if (!document.hidden) go(i + 1); }, EVERY);
    return () => clearInterval(t);
  });
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<section class="hs" bind:this={root} aria-roledescription="карусель" aria-label="Главное о клинике"
  onpointerenter={(e) => { if (e.pointerType === 'mouse') held = true; }} onpointerleave={() => (held = false)} onfocusin={() => (held = true)} onfocusout={() => (held = false)}>
  <div class="hs-track" bind:this={track} {onscroll} ontouchstart={() => (playing = false)} onwheel={(e) => { if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) playing = false; }}>
    {#each slides as s, i (s.id)}
      <div class="hs-slide" role="group" aria-label={`${i + 1} из ${slides.length}: ${s.tab}`} inert={i !== cur}>
        <picture>
          <source media="(max-width: 760px)" srcset={s.srcM || `${imgBase}/${s.img}-m.webp`} width="700" height="800" />
          <img src={s.src || `${imgBase}/${s.img}.webp`} width="1536" height="1024" alt="" loading={i ? 'lazy' : 'eager'} fetchpriority={i ? 'low' : 'high'} decoding="async" />
        </picture>
        <div class="hs-txt">
          {#if s.kicker}<p class="hs-kick">{s.kicker}</p>{/if}
          <svelte:element this={i || !h1 ? 'h2' : 'h1'} class={s.lines ? 'c-display hs-lines' : 'c-display'}>{#if s.lines}{#each s.lines as l, k (l)}<span>{l}{#if k < s.lines.length - 1}<i class="c-sr">, </i>{/if}</span>{/each}{:else}{s.title}{/if}</svelte:element>
          {#if s.text}<p class="c-lead">{s.text}</p>{/if}
          {#if s.price}<p class="hs-price c-num">{s.price}</p>{/if}
          <div class="hs-act">
            <a class="c-btn c-btn--primary c-btn--big" href={s.href}>{s.cta}</a>
            {#if s.cta2}<a class="c-btn c-btn--line c-btn--big" href={s.href2}>{s.cta2}</a>{/if}
          </div>
        </div>
      </div>
    {/each}
  </div>
  <div class="hs-bar">
    <p class="hs-now c-num" aria-hidden="true">{cur + 1} из {slides.length}</p>
    <div class="hs-names"><div class="hs-tabs" bind:this={tabs}>{#each slides as s, i (s.id)}<button type="button" class="hs-dot" aria-current={cur === i ? 'true' : undefined} onclick={() => pick(i)}><span>{s.tab}</span></button>{/each}</div></div>
    <div class="hs-ctl">
      <button type="button" class="hs-play" disabled={!ready} aria-label={playing ? 'Остановить смену баннеров' : 'Включить смену баннеров'} onclick={() => { playing = !playing; }}>
        <svg viewBox="0 0 24 24" aria-hidden="true">{#if playing}<path d="M9 6v12M15 6v12" />{:else}<path d="M8 5.5v13l10-6.5z" fill="currentColor" />{/if}</svg>
      </button>
      <button type="button" aria-label="Предыдущий баннер" onclick={() => pick(want - 1)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14 6-6 6 6 6" /></svg></button>
      <button type="button" aria-label="Следующий баннер" onclick={() => pick(want + 1)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m10 6 6 6-6 6" /></svg></button>
    </div>
  </div>
</section>

<style>
  .hs { position: relative; height: 100%; overflow: hidden; border-radius: var(--c-r-card); background: #e6eaf4; }
  .hs-track { display: flex; height: 100%; overflow-x: auto; scroll-snap-type: x mandatory; overscroll-behavior-x: contain; scrollbar-width: none; }
  .hs-track::-webkit-scrollbar { display: none; }
  .hs-slide { position: relative; flex: 0 0 100%; min-width: 0; display: grid; grid-template-columns: minmax(0, 1fr); align-items: start; min-height: 520px; scroll-snap-align: start; scroll-snap-stop: always; }
  .hs-slide picture, .hs-slide img { position: absolute; inset: 0; width: 100%; height: 100%; }
  .hs-slide img { object-fit: cover; object-position: 100% 40%; }
  .hs-txt { position: relative; display: grid; gap: 16px; max-width: min(53%, 480px); padding: clamp(28px, 3.4vw, 44px); padding-bottom: 96px; }
  .hs-txt .c-display { font-size: clamp(1.875rem, 1.1rem + 2vw, 2.75rem); }
  .hs-txt .c-lead { margin: 0; color: #343c60; }
  .hs-kick { margin: 0; color: var(--c-brand); font-size: 1rem; font-weight: 600; line-height: 1.3; }
  .hs-txt .hs-lines { display: grid; gap: 8px; font-size: clamp(1.5rem, 1rem + 1.4vw, 2.125rem); line-height: 1.15; }
  .hs-price { margin: 0; font-size: clamp(1.75rem, 1.2rem + 1.4vw, 2.25rem); font-weight: 700; line-height: 1.1; letter-spacing: -0.02em; color: var(--c-ink); }
  .hs-now { display: none; }
  .hs-act { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 8px; }

  .hs-bar { position: absolute; inset: auto 16px 16px; display: flex; align-items: center; justify-content: space-between; gap: 12px; pointer-events: none; }
  .hs-bar > * { pointer-events: auto; }
  .hs-tabs, .hs-ctl { display: flex; gap: 2px; padding: 4px; }
  .hs-names, .hs-ctl, .hs-now { border-radius: 14px; background: rgba(255, 255, 255, 0.94); }
  .hs-names { min-width: 0; overflow: hidden; }
  /* More names than fit: the row scrolls, and the faded edge shows that it goes on. */
  .hs-tabs { overflow-x: auto; scrollbar-width: none; mask-image: linear-gradient(90deg, transparent 0, #000 12px calc(100% - 32px), transparent 100%); padding-inline: 12px 32px; }
  .hs-tabs::-webkit-scrollbar { display: none; }
  .hs-ctl { flex: none; }
  .hs-bar button { min-height: 44px; border: 0; border-radius: 10px; background: none; color: var(--c-ink); cursor: pointer; transition: background-color 0.15s ease-out, color 0.15s ease-out; }
  .hs-tabs button { flex: none; padding: 0 9px; font-size: 0.875rem; font-weight: 500; white-space: nowrap; }
  .hs-tabs button:focus-visible, .hs-ctl button:focus-visible { outline-offset: -3px; }
  .hs-tabs button[aria-current] { background: var(--c-ink); color: #fff; }
  .hs-ctl button { display: grid; place-items: center; width: 44px; padding: 0; }
  .hs-ctl svg { width: 22px; height: 22px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
  @media (hover: hover) { .hs-bar button:not([aria-current]):hover { background: var(--c-brand-soft); } }
  @media (max-width: 760px) {
    /* Text first, the picture under it: nothing is printed over a face. The row of names gives way to «3 из 10»: the direction is already named above the title. */
    .hs { height: auto; background: var(--c-surface); }
    .hs-track { height: auto; }
    .hs-slide { min-height: 0; grid-template-rows: auto minmax(230px, 1fr); }
    .hs-slide picture { position: relative; order: 2; align-self: stretch; height: auto; }
    .hs-slide img { object-position: 50% 24%; }
    .hs-txt { max-width: none; padding: 20px; gap: 10px; }
    .hs-txt .hs-act { margin-top: 4px; }
    .hs-kick { font-size: 0.9375rem; }
    .hs-now { display: block; margin: 0; padding: 10px; font-size: 0.9375rem; font-weight: 600; line-height: 24px; white-space: nowrap; }
    .hs-names { display: none; }
    .hs-bar { position: static; padding: 6px 10px; }
  }
  @media (max-width: 400px) { .hs-act .c-btn { flex: 1 1 100%; } }
</style>
