<script lang="ts">
  // Home banner (src/srcM: photos chosen in the WordPress admin): three slides the visitor turns himself (swipe, buttons). No autoplay.
  export interface HeroSlide { id: string; tab: string; title: string; text: string; price?: string; img: string; src?: string; srcM?: string; cta: string; href: string; cta2?: string; href2?: string }
  let { slides, imgBase }: { slides: HeroSlide[]; imgBase: string } = $props();
  let track: HTMLElement;
  let cur = $state(0);
  const go = (i: number) => track.scrollTo({ left: i * track.clientWidth, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  const onscroll = () => { cur = Math.round(track.scrollLeft / track.clientWidth); };
</script>

<section class="hs" aria-roledescription="карусель" aria-label="Главное о клинике">
  <div class="hs-track" bind:this={track} {onscroll}>
    {#each slides as s, i (s.id)}
      <div class="hs-slide" role="group" aria-label={`${i + 1} из ${slides.length}: ${s.tab}`} inert={i !== cur}>
        <picture>
          <source media="(max-width: 760px)" srcset={s.srcM || `${imgBase}/${s.img}-m.webp`} width="700" height="800" />
          <img src={s.src || `${imgBase}/${s.img}.webp`} width="1536" height="1024" alt="" loading={i ? 'lazy' : 'eager'} fetchpriority={i ? 'low' : 'high'} decoding="async" />
        </picture>
        <div class="hs-txt">
          <svelte:element this={i ? 'h2' : 'h1'} class="c-display">{s.title}</svelte:element>
          <p class="c-lead">{s.text}</p>
          <div class="hs-act">
            <a class="c-btn c-btn--primary c-btn--big" href={s.href}>{s.cta}</a>
            {#if s.cta2}<a class="c-btn c-btn--line c-btn--big" href={s.href2}>{s.cta2}</a>{/if}
          </div>
        </div>
      </div>
    {/each}
  </div>
  <div class="hs-tabs">{#each slides as s, i (s.id)}<button type="button" aria-current={cur === i ? 'true' : undefined} onclick={() => go(i)}>{s.tab}</button>{/each}</div>
</section>

<style>
  .hs { position: relative; height: 100%; overflow: hidden; border-radius: var(--c-r-card); background: #e6eaf4; }
  .hs-track { display: flex; height: 100%; overflow-x: auto; scroll-snap-type: x mandatory; overscroll-behavior-x: contain; scrollbar-width: none; }
  .hs-track::-webkit-scrollbar { display: none; }
  .hs-slide { position: relative; flex: 0 0 100%; min-width: 0; display: grid; align-items: start; min-height: 500px; scroll-snap-align: start; scroll-snap-stop: always; }
  .hs-slide picture, .hs-slide img { position: absolute; inset: 0; width: 100%; height: 100%; }
  .hs-slide img { object-fit: cover; object-position: 100% 40%; }
  .hs-txt { position: relative; display: grid; gap: 16px; max-width: min(56%, 500px); padding: clamp(28px, 3.4vw, 48px); padding-bottom: 88px; }
  .hs-txt .c-lead { margin: 0; color: #343c60; }
  .hs-act { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 8px; }
  .hs-tabs { position: absolute; left: clamp(20px, 3.4vw, 48px); bottom: 24px; display: flex; gap: 4px; padding: 4px; border-radius: 14px; background: rgba(255, 255, 255, 0.92); }
  .hs-tabs button { min-height: 40px; padding: 0 14px; border: 0; border-radius: 10px; background: none; font-size: 0.9375rem; font-weight: 500; white-space: nowrap; cursor: pointer; transition: background-color 0.15s ease-out, color 0.15s ease-out; }
  .hs-tabs button[aria-current] { background: var(--c-ink); color: #fff; }
  @media (hover: hover) { .hs-tabs button:not([aria-current]):hover { background: var(--c-brand-soft); } }
  @media (max-width: 760px) {
    /* Text first, the picture under it: nothing is printed over a face. */
    .hs { background: var(--c-surface); }
    .hs-slide { min-height: 0; grid-template-rows: auto minmax(0, 1fr); }
    .hs-slide picture { position: relative; order: 2; height: 250px; }
    .hs-slide img { object-position: 50% 24%; }
    .hs-txt { max-width: none; padding: 20px; gap: 12px; }
    .hs-txt .hs-act { margin-top: 4px; }
    .hs-tabs { left: 50%; bottom: 12px; transform: translateX(-50%); }
    .hs-tabs button { min-height: 44px; }
  }
  @media (max-width: 400px) { .hs-act .c-btn { flex: 1 1 100%; } .hs-tabs button { padding: 0 11px; } }
</style>
