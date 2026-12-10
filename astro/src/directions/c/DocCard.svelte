<script lang="ts">
  // Direction C doctor card, one for the catalogue, the home page, departments and «Похожие врачи».
  // A portrait in an arch with the specialty «табличка» resting on its edge, the name, two figures a patient compares
  // (rating with the number of reviews, experience), then where, how much and «Записаться».
  // The whole card opens the doctor page (stretched name link); reviews and «Записаться» stay separate targets.
  import type { CDoc } from './data';

  let { d, reviewsUrl, eager = false }: { d: CDoc; reviewsUrl: string; eager?: boolean } = $props();

  const plural = (n: number, one: string, few: string, many: string) => { const m10 = n % 10, m100 = n % 100; return m10 === 1 && m100 !== 11 ? one : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? few : many; };
  const fmt = (n: number) => n.toLocaleString('ru-RU', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const rub = (n: number) => new Intl.NumberFormat('ru-RU').format(n) + ' ₽';
  const ADDR: Record<string, string> = { kazanskoe: 'Казанское ш., 7 к1', novaya: 'Новая, 28', varvarskaya: 'Варварская, 13', piskunova: 'Пискунова, 21/2' };

  const exp = $derived(d.since ? 2026 - d.since : 0);
  const spec = $derived(d.specs[0] ?? d.role);
  const more = $derived(d.specs.slice(1));
</script>

<article class="dc" aria-labelledby={`dc-n-${d.id}`}>
  <div class="dc-photo">
    {#if d.photo}<img src={d.photo} alt="" loading={eager ? 'eager' : 'lazy'} width="360" height="450" />{:else}<span class="dc-initials" aria-hidden="true">{d.initials}</span>{/if}
  </div>

  <div class="dc-body">
    <p class="dc-plate" title={d.specs.length > 1 ? d.specs.join(', ') : undefined}>
      <span class="dc-plate__t">{spec}</span>
      {#if more.length}<span class="dc-plate__more" aria-hidden="true">+{more.length}</span><span class="c-sr">, а также {more.join(', ').toLowerCase()}</span>{/if}
    </p>
    <h3 class="dc-name" id={`dc-n-${d.id}`}><a href={d.href}>{d.name}</a></h3>
    {#if d.degree || d.kids}
      <p class="dc-notes">
        {#if d.kids}<span class="dc-kids">Детский врач</span>{/if}
        {#if d.degree}<span>{d.degree === 'dmn' ? 'Доктор наук' : 'Кандидат наук'}</span>{/if}
      </p>
    {/if}
    <div class="dc-stats">
        {#if d.rating}
          <a class="dc-stat dc-stat--link" href={`${reviewsUrl}?doctor=${d.id}`}>
            <b><span class="dc-star" aria-hidden="true">★</span> {fmt(d.rating.avg)}<span class="c-sr"> из 5,</span></b>
            <span>{d.rating.count} {plural(d.rating.count, 'отзыв', 'отзыва', 'отзывов')}</span>
          </a>
        {/if}
        {#if exp}
          <p class="dc-stat"><b>{exp} {plural(exp, 'год', 'года', 'лет')}</b><span>опыт</span></p>
        {/if}
        {#if !d.rating && !exp}<p class="dc-stat dc-stat--empty"><span>Отзывов пока нет</span></p>{/if}
      </div>
  </div>

  <div class="dc-foot">
    <p class="dc-meta">
      {#if d.addresses[0]}
        <span class="dc-addr">
          <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M8 15s5-4.6 5-8.5A5 5 0 0 0 3 6.5C3 10.4 8 15 8 15Z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" /><circle cx="8" cy="6.5" r="1.8" fill="currentColor" /></svg>
          <span>{ADDR[d.addresses[0]] ?? d.addresses[0]}{#if d.addresses.length > 1}{' '}и ещё {d.addresses.length - 1}{/if}</span>
        </span>
      {/if}
      {#if d.price != null}<span class="dc-price">{#if d.price === 0}Консультация <b>бесплатно</b>{:else}Приём <b>{rub(d.price)}</b>{/if}</span>{/if}
    </p>
    <a class="c-btn c-btn--primary dc-cta" href={`${d.href}#booking`}>Записаться<span class="c-sr"> к врачу {d.name}</span></a>
  </div>
</article>

<style>
  .dc {
    --pad: 8px;
    position: relative; container-type: inline-size;
    height: 100%; display: grid; grid-template-rows: auto 1fr auto; min-width: 0;
    padding: var(--pad); border-radius: 28px; background: var(--c-surface);
    box-shadow: 0 0 0 1px rgba(16, 22, 63, 0.05), 0 18px 40px -30px rgba(16, 22, 63, 0.45);
    transition: transform 0.3s var(--c-ease), box-shadow 0.3s var(--c-ease);
  }

  /* Portrait: an arch exactly as wide as the card (50cqw is half the card's content width), corners matched to the card. */
  .dc-photo { position: relative; display: grid; place-items: center; aspect-ratio: 1 / 1.12; overflow: hidden; border-radius: 50cqw 50cqw 20px 20px; background: linear-gradient(165deg, var(--c-brand-soft) 10%, #fff0e1 95%); }
  .dc-photo::after { content: ''; position: absolute; inset: 0; background: linear-gradient(180deg, transparent 62%, rgba(0, 26, 139, 0.22)); pointer-events: none; }
  .dc-photo img { width: 100%; height: 100%; object-fit: cover; object-position: 50% 12%; transition: transform 0.6s var(--c-ease); }
  .dc-initials { font-size: clamp(2rem, 14cqw, 3rem); font-weight: 700; letter-spacing: -0.03em; color: var(--c-brand); opacity: 0.85; }

  .dc-body { display: grid; justify-items: center; align-content: start; gap: 8px; min-width: 0; padding: 0 6px 14px; text-align: center; }

  /* The specialty plate rests on the arch's bottom edge. */
  .dc-plate { position: relative; z-index: 1; pointer-events: none; display: inline-flex; align-items: center; gap: 6px; max-width: 100%; margin: -19px 0 2px; padding: 7px 8px 7px 14px; border-radius: 999px; background: var(--c-surface); color: var(--c-brand); font-size: 0.875rem; font-weight: 600; line-height: 1.2; box-shadow: 0 0 0 1px rgba(0, 26, 139, 0.08), 0 8px 18px -10px rgba(0, 26, 139, 0.55); transition: background-color 0.25s ease, color 0.25s ease; }
  .dc-plate:not(:has(.dc-plate__more)) { padding-right: 14px; }
  .dc-plate__t { min-width: 0; overflow-wrap: anywhere; }
  .dc-plate__more { flex: none; display: inline-grid; place-items: center; min-width: 24px; height: 22px; padding: 0 6px; border-radius: 999px; background: var(--c-brand); color: #fff; font-size: 0.75rem; font-weight: 700; font-variant-numeric: tabular-nums; transition: background-color 0.25s ease, color 0.25s ease; }

  .dc-name { min-height: 2.5em; display: grid; align-items: center; font-size: 1.125rem; font-weight: 650; line-height: 1.25; letter-spacing: -0.015em; text-wrap: balance; }
  .dc-name a { color: var(--c-ink); text-decoration: none; }
  .dc-name a::after { content: ''; position: absolute; inset: 0; border-radius: inherit; z-index: 0; }
  .dc-name a:focus-visible { outline: none; }
  .dc-name a:focus-visible::after { outline: 3px solid var(--c-focus); outline-offset: 3px; border-radius: 28px; }

  .dc-notes { display: flex; flex-wrap: wrap; justify-content: center; gap: 4px 8px; margin: -2px 0 0; font-size: 0.8125rem; color: var(--c-muted); }
  .dc-kids { padding: 1px 8px; border-radius: 999px; background: #fff1e2; color: var(--c-accent-ink); font-weight: 600; }

  /* Two figures side by side, the comparison a patient makes between cards. */
  .dc-stats { width: 100%; display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; margin-top: 2px; border-radius: 18px; background: var(--c-bg); }
  .dc-stat { position: relative; display: grid; gap: 1px; align-content: center; min-height: 54px; margin: 0; padding: 8px 4px; border-radius: inherit; color: inherit; text-decoration: none; }
  .dc-stat + .dc-stat::before { content: ''; position: absolute; left: 0; top: 12px; bottom: 12px; border-left: 1px solid var(--c-line); }
  .dc-stat b { font-size: 1rem; font-weight: 700; letter-spacing: -0.01em; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .dc-stat span:not(.c-sr):not(.dc-star) { font-size: 0.75rem; color: var(--c-muted); white-space: nowrap; }
  .dc-star { color: var(--c-accent); }
  .dc-stat--empty span:not(.c-sr) { font-size: 0.8125rem !important; }
  .dc-stat--link { z-index: 1; }
  .dc-stat--link span:not(.c-sr):not(.dc-star) { text-decoration: underline; text-decoration-color: color-mix(in srgb, currentColor 40%, transparent); text-underline-offset: 0.2em; }
  .dc-stat--link:hover { background: var(--c-brand-soft); }
  .dc-stat--link:focus-visible { outline: 3px solid var(--c-focus); outline-offset: 0; }

  .dc-foot { display: grid; gap: 10px; padding: 12px 6px 6px; border-top: 1px dashed var(--c-line); }
  .dc-meta { display: grid; justify-items: center; gap: 2px; margin: 0; font-size: 0.8125rem; line-height: 1.35; text-align: center; }
  .dc-addr { display: inline-flex; align-items: center; gap: 4px; max-width: 100%; color: var(--c-muted); }
  .dc-addr svg { flex: none; color: var(--c-brand); }
  .dc-addr > span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .dc-price b { white-space: nowrap; }
  .dc-cta { position: relative; z-index: 1; width: 100%; min-height: 46px; }
  .dc-cta:focus-visible { outline: 3px solid var(--c-focus); outline-offset: 2px; }

  @media (hover: hover) and (prefers-reduced-motion: no-preference) {
    .dc:hover { transform: translateY(-4px); box-shadow: 0 0 0 1px rgba(0, 26, 139, 0.08), 0 30px 56px -34px rgba(0, 26, 139, 0.5); }
    .dc:hover .dc-photo img { transform: scale(1.04); }
  }
  @media (hover: hover) {
    .dc:hover .dc-plate { background: var(--c-brand); color: #fff; }
    .dc:hover .dc-plate__more { background: #fff; color: var(--c-brand); }
    .dc:hover .dc-name a { color: var(--c-brand); }
  }

  /* Narrow cards (two in a row on a phone). */
  @container (max-width: 200px) {
    .dc-body { padding-inline: 0; gap: 6px; }
    .dc-plate { margin-top: -16px; padding: 5px 6px 5px 10px; font-size: 0.75rem; gap: 4px; }
    .dc-plate:not(:has(.dc-plate__more)) { padding-right: 10px; }
    .dc-plate__more { min-width: 20px; height: 18px; font-size: 0.6875rem; padding: 0 5px; }
    .dc-name { font-size: 0.9375rem; font-weight: 600; }
    .dc-notes { font-size: 0.75rem; }
    .dc-stats { border-radius: 14px; }
    .dc-stat { min-height: 48px; padding: 6px 2px; }
    .dc-stat b { font-size: 0.9375rem; }
    .dc-stat span:not(.c-sr):not(.dc-star) { font-size: 0.6875rem; }
    .dc-foot { padding: 10px 0 0; gap: 8px; }
    .dc-meta { font-size: 0.75rem; }
    .dc-cta { min-height: 44px; padding-inline: 6px; font-size: 0.9375rem; }
  }
  @media (max-width: 640px) { .dc { --pad: 6px; border-radius: 24px; } .dc-photo { border-radius: 50cqw 50cqw 18px 18px; } }
  /* One card per row on the narrowest phones: a lower arch so the list stays short. */
  @media (max-width: 359px) { @container (min-width: 240px) { .dc-photo { aspect-ratio: 4 / 3.3; } .dc-photo img { object-position: 50% 10%; } } }
  @media (prefers-reduced-motion: reduce) { .dc, .dc-photo img { transition: none; } }
</style>
