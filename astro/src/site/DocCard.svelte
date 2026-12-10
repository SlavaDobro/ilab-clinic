<script lang="ts">
  // Doctor card, one for the catalogue, the home page, departments and «Похожие врачи».
  // Portrait on top whose lower edge curves like the mascot's smile; the rating sits on the photo,
  // little tags (детский врач, учёная степень) in its corner. Below: name, specialty, the two figures
  // a patient compares between cards (стаж, приём), the address and «Записаться».
  // The whole card opens the doctor page (stretched name link); reviews and «Записаться» stay separate targets.
  import type { CDoc } from './data';

  // slots: the catalogue passes the nearest free times, so a patient can book a slot straight from the card
  // (the other way in is «Записаться», which opens the doctor's full schedule).
  type Slots = { day: string; times: { t: string; href: string }[] };
  let { d, reviewsUrl, eager = false, slots }: { d: CDoc; reviewsUrl: string; eager?: boolean; slots?: Slots } = $props();

  const plural = (n: number, one: string, few: string, many: string) => { const m10 = n % 10, m100 = n % 100; return m10 === 1 && m100 !== 11 ? one : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? few : many; };
  const fmt = (n: number) => n.toLocaleString('ru-RU', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const rub = (n: number) => new Intl.NumberFormat('ru-RU').format(n) + ' ₽';
  const ADDR: Record<string, string> = { kazanskoe: 'Казанское ш., 7 к1', novaya: 'Новая, 28', varvarskaya: 'Варварская, 13', piskunova: 'Пискунова, 21/2' };

  const exp = $derived(d.since ? 2026 - d.since : 0);
  const spec = $derived(d.specs[0] ?? d.role);
  const more = $derived(d.specs.slice(1));
  // Surname on its own line, given names under it: every card gets the same two-line name.
  const surname = $derived(d.name.split(' ')[0]);
  const given = $derived(d.name.split(' ').slice(1).join(' '));
</script>

<article class="dc" aria-labelledby={`dc-n-${d.id}`}>
  <div class="dc-photo">
    {#if d.photo}<img src={d.photo} alt="" loading={eager ? 'eager' : 'lazy'} width="360" height="400" />{:else}<span class="dc-initials" aria-hidden="true">{d.initials}</span>{/if}
    {#if d.kids || d.degree}
      <p class="dc-tags">
        {#if d.kids}<span class="dc-tag dc-tag--kids">Детский врач</span>{/if}
        {#if d.degree}<span class="dc-tag">{d.degree === 'dmn' ? 'Доктор наук' : 'Кандидат наук'}</span>{/if}
      </p>
    {/if}
    {#if d.rating}
      <a class="dc-rate" href={`${reviewsUrl}?doctor=${d.id}`}>
        <span class="dc-star" aria-hidden="true">★</span><b>{fmt(d.rating.avg)}</b><span class="c-sr"> из 5,</span>
        <span class="dc-rate__n">{d.rating.count} {plural(d.rating.count, 'отзыв', 'отзыва', 'отзывов')}</span>
      </a>
    {:else}
      <span class="dc-rate dc-rate--none">Отзывов пока нет</span>
    {/if}
  </div>

  <div class="dc-body">
    <h3 class="dc-name" id={`dc-n-${d.id}`}><a href={d.href} title={d.name}><span class="dc-name__s">{surname}</span> <span class="dc-name__g">{given}</span></a></h3>
    <p class="dc-spec" title={d.specs.length > 1 ? d.specs.join(', ') : undefined}>
      <span>{spec}</span>
      {#if more.length}<span class="dc-more" aria-hidden="true">+{more.length}</span><span class="c-sr">, а также {more.join(', ').toLowerCase()}</span>{/if}
    </p>
    <!-- Both figures are always there, so cards in a row line up; a missing one reads as a dash. -->
    <dl class="dc-facts">
      <div><dt>Стаж</dt><dd class:dc-none={!exp}>{exp ? `${exp} ${plural(exp, 'год', 'года', 'лет')}` : '—'}</dd></div>
      <div><dt>Приём врача</dt><dd class:dc-none={d.price == null}>{d.price == null ? '—' : d.price === 0 ? 'бесплатно' : `от ${rub(d.price)}`}</dd></div>
    </dl>
    {#if d.addresses[0]}
      <p class="dc-addr">
        <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M8 15s5-4.6 5-8.5A5 5 0 0 0 3 6.5C3 10.4 8 15 8 15Z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" /><circle cx="8" cy="6.5" r="1.8" fill="currentColor" /></svg>
        <span>{ADDR[d.addresses[0]] ?? d.addresses[0]}{#if d.addresses.length > 1}{' '}и ещё {d.addresses.length - 1}{/if}</span>
      </p>
    {/if}
  </div>

  {#if slots?.times.length}
    <div class="dc-slots">
      <p class="dc-slots__t"><span class="dc-slots__dot" aria-hidden="true"></span>Свободно <b>{slots.day}</b></p>
      <ul class="dc-slots__list">
        {#each slots.times as s}<li><a class="dc-slot" href={s.href}>{s.t}<span class="c-sr">, {slots.day}, записаться к врачу {d.name}</span></a></li>{/each}
      </ul>
    </div>
  {/if}

  <a class="c-btn c-btn--primary dc-cta" href={`${d.href}#booking`}>
    <span>Записаться</span><span class="c-sr"> к врачу {d.name}</span>
    <svg class="dc-cta__arrow" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M3 8h9m-4-4 4 4-4 4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" /></svg>
  </a>
</article>

<style>
  .dc {
    --pad: 8px;
    position: relative; container-type: inline-size;
    height: 100%; display: grid; grid-template-rows: auto 1fr auto auto; min-width: 0;
    padding: var(--pad); border-radius: 26px; background: var(--c-surface);
    box-shadow: 0 0 0 1px rgba(16, 22, 63, 0.05), 0 18px 40px -30px rgba(16, 22, 63, 0.45);
    transition: transform 0.3s var(--c-ease), box-shadow 0.3s var(--c-ease);
  }

  /* Portrait. Its lower edge is a soft downward curve, the same smile the mascot wears. */
  .dc-photo {
    position: relative; display: grid; place-items: center; aspect-ratio: 1 / 1.08; overflow: hidden;
    border-radius: 19px 19px 50% 50% / 19px 19px 11% 11%;
    background: linear-gradient(165deg, var(--c-brand-soft) 10%, #fff0e1 95%);
  }
  .dc-photo::after { content: ''; position: absolute; inset: 0; background: linear-gradient(180deg, transparent 58%, rgba(0, 26, 139, 0.2)); pointer-events: none; }
  .dc-photo img { width: 100%; height: 100%; object-fit: cover; object-position: 50% 12%; }
  .dc-initials { font-size: clamp(2rem, 14cqw, 3rem); font-weight: 700; letter-spacing: -0.03em; color: var(--c-brand); opacity: 0.85; }

  /* Glass labels on the photo. */
  .dc-tags { position: absolute; z-index: 1; top: 10px; left: 10px; right: 10px; display: flex; flex-wrap: wrap; gap: 4px; margin: 0; pointer-events: none; }
  .dc-tag { padding: 4px 9px; border-radius: 999px; background: rgba(255, 255, 255, 0.86); backdrop-filter: blur(6px); color: var(--c-brand); font-size: 0.75rem; font-weight: 600; line-height: 1.2; box-shadow: 0 4px 12px -6px rgba(0, 26, 139, 0.4); }
  .dc-tag--kids { background: rgba(255, 241, 226, 0.92); color: var(--c-accent-ink); }
  .dc-rate {
    position: absolute; z-index: 2; left: 10px; bottom: 14px;
    display: inline-flex; align-items: center; gap: 5px; max-width: calc(100% - 20px); min-height: 30px; padding: 4px 11px 4px 9px;
    border-radius: 999px; background: rgba(255, 255, 255, 0.9); backdrop-filter: blur(6px);
    color: var(--c-ink); font-size: 0.8125rem; line-height: 1.2; text-decoration: none; white-space: nowrap;
    box-shadow: 0 6px 16px -8px rgba(0, 26, 139, 0.5);
    transition: background-color 0.2s ease, color 0.2s ease;
  }
  .dc-rate b { font-weight: 700; font-variant-numeric: tabular-nums; }
  .dc-rate__n { color: var(--c-muted); overflow: hidden; text-overflow: ellipsis; }
  .dc-rate__n::before { content: '·'; margin-right: 5px; color: var(--c-line); }
  .dc-rate--none { z-index: 1; color: var(--c-muted); pointer-events: none; }
  a.dc-rate:hover { background: var(--c-brand); color: #fff; }
  a.dc-rate:hover .dc-rate__n { color: rgba(255, 255, 255, 0.85); }
  a.dc-rate:focus-visible { outline: 3px solid var(--c-focus); outline-offset: 2px; }
  .dc-star { color: var(--c-accent); }

  .dc-body { display: grid; align-content: start; gap: 6px; min-width: 0; padding: 12px 8px 14px; }
  /* Name in two fixed lines: the surname set large, given names quieter beneath it. */
  .dc-name { display: grid; line-height: 1.2; }
  .dc-name__s, .dc-name__g { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .dc-name__s { font-size: 1.25rem; font-weight: 700; letter-spacing: -0.02em; }
  .dc-name__g { margin-top: 2px; font-size: 0.9375rem; font-weight: 500; color: var(--c-ink-2, #3b4270); }
  .dc-name a { color: var(--c-ink); text-decoration: none; }
  .dc-name a::after { content: ''; position: absolute; inset: 0; border-radius: inherit; z-index: 0; }
  .dc-name a:focus-visible { outline: none; }
  .dc-name a:focus-visible::after { outline: 3px solid var(--c-focus); outline-offset: 3px; }
  .dc-spec { display: flex; align-items: center; gap: 6px; height: 1.5em; margin: 2px 0 0; color: var(--c-muted); font-size: 0.875rem; line-height: 1.35; }
  .dc-spec > span:first-child { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .dc-more { flex: none; padding: 0 7px; line-height: 1.5; border-radius: 999px; background: var(--c-brand-soft); color: var(--c-brand); font-size: 0.75rem; font-weight: 700; font-variant-numeric: tabular-nums; }

  /* The two figures a patient compares between cards. */
  .dc-facts { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: 10px; margin: 6px 0 0; }
  .dc-facts div { display: grid; gap: 1px; min-width: 0; }
  .dc-facts dt { color: var(--c-muted); font-size: 0.75rem; }
  .dc-facts dd.dc-none { color: var(--c-muted); font-weight: 500; }
  .dc-facts dd { margin: 0; font-size: 1rem; font-weight: 700; letter-spacing: -0.01em; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .dc-addr { display: flex; align-items: center; gap: 4px; margin: 4px 0 0; color: var(--c-muted); font-size: 0.8125rem; }
  .dc-addr svg { flex: none; color: var(--c-brand); }
  .dc-addr > span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

  /* Nearest free times: three soft chips; each one opens booking with that slot already picked. */
  .dc-slots { display: grid; gap: 6px; padding: 0 6px 10px; }
  .dc-slots__t { display: flex; align-items: center; gap: 6px; margin: 0; font-size: 0.75rem; color: var(--c-muted); }
  .dc-slots__t b { color: var(--c-ink); font-weight: 600; }
  .dc-slots__dot { width: 7px; height: 7px; border-radius: 50%; background: #2fa55a; box-shadow: 0 0 0 3px rgba(47, 165, 90, 0.18); }
  .dc-slots__list { list-style: none; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; margin: 0; padding: 0; }
  .dc-slot { position: relative; z-index: 1; display: grid; place-items: center; min-height: 40px; border-radius: 12px; background: var(--c-brand-soft); color: var(--c-brand); font-size: 0.875rem; font-weight: 650; font-variant-numeric: tabular-nums; text-decoration: none; transition: background-color 0.15s ease, color 0.15s ease; }
  .dc-slot:hover { background: var(--c-brand); color: #fff; }
  .dc-slot:focus-visible { outline: 3px solid var(--c-focus); outline-offset: 2px; }
  .dc-cta { position: relative; z-index: 1; width: 100%; min-height: 48px; gap: 8px; border-radius: 16px; }
  .dc-cta__arrow { flex: none; transition: transform 0.25s var(--c-ease); }
  .dc-cta:focus-visible { outline: 3px solid var(--c-focus); outline-offset: 2px; }

  @media (hover: hover) and (prefers-reduced-motion: no-preference) {
    .dc:hover { transform: translateY(-4px); box-shadow: 0 0 0 1px rgba(0, 26, 139, 0.08), 0 30px 56px -34px rgba(0, 26, 139, 0.5); }
    .dc-cta:hover .dc-cta__arrow { transform: translateX(3px); }
  }
  @media (hover: hover) { .dc:hover .dc-name a { color: var(--c-brand); } }

  /* Narrow cards (two in a row on a phone). */
  @container (max-width: 200px) {
    .dc-tags { top: 7px; left: 7px; right: 7px; }
    .dc-tag { padding: 3px 7px; font-size: 0.6875rem; }
    .dc-rate { left: 7px; bottom: 10px; min-height: 26px; padding: 3px 8px 3px 7px; gap: 4px; font-size: 0.75rem; }
    .dc-rate__n { display: none; }
    .dc-rate--none { display: none; }
    .dc-body { padding: 10px 4px 12px; gap: 4px; }
    .dc-name__s { font-size: 1rem; }
    .dc-name__g { font-size: 0.8125rem; }
    .dc-spec { font-size: 0.75rem; }
    .dc-facts { gap: 6px; }
    .dc-facts dt { font-size: 0.6875rem; }
    .dc-facts dd { font-size: 0.875rem; }
    .dc-addr { font-size: 0.75rem; }
    .dc-slots { padding: 0 2px 8px; gap: 5px; }
    .dc-slots__t { font-size: 0.6875rem; }
    .dc-slots__list { gap: 4px; }
    .dc-slot { min-height: 36px; border-radius: 10px; font-size: 0.8125rem; }
    .dc-cta { min-height: 44px; padding-inline: 6px; font-size: 0.9375rem; border-radius: 14px; }
    .dc-cta__arrow { display: none; }
  }
  @media (max-width: 640px) { .dc { --pad: 6px; border-radius: 22px; } }
  /* One card per row on the narrowest phones: a lower photo so the list stays short. */
  @media (max-width: 359px) { @container (min-width: 240px) { .dc-photo { aspect-ratio: 4 / 3.3; } .dc-photo img { object-position: 50% 10%; } } }
  @media (prefers-reduced-motion: reduce) { .dc, .dc-cta__arrow { transition: none; } }
</style>
