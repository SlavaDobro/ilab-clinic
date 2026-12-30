<script lang="ts">
  // Doctor card, one for the catalogue, the home page, departments and «Похожие врачи».
  // Portrait on top with nothing over it. Below: rating and little tags (детский врач, учёная степень), name, specialty, the two figures
  // a patient compares between cards (стаж, приём), the address and «Записаться».
  // The whole card opens the doctor page (stretched name link); reviews and «Записаться» stay separate targets.
  import type { CDoc } from './data';

  // slots: the catalogue passes the nearest free times, so a patient can book a slot straight from the card
  // (the other way in is «Записаться», which opens the doctor's full schedule).
  type Slots = { day: string; times: { t: string; href: string }[] };
  let { d, reviewsUrl, eager = false, slots }: { d: CDoc; reviewsUrl: string; eager?: boolean; slots?: Slots } = $props();

  const plural = (n: number, one: string, few: string, many: string) => { const m10 = n % 10, m100 = n % 100; return m10 === 1 && m100 !== 11 ? one : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? few : many; };
  const fmt = (n: number) => n.toLocaleString('ru-RU', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const rub = (n: number) => n.toLocaleString('ru-RU') + ' ₽'; // toLocaleString: the WordPress copy of this card (PHP) knows it
  const ADDR: Record<string, string> = { kazanskoe: 'Казанское ш., 7 к1', novaya: 'Новая, 28', 'kazanskoe-9': 'Казанское ш., 9', varvarskaya: 'Варварская, 13', dolgopolova: 'Долгополова, 17/38', piskunova: 'Пискунова, 21/2' };

  const exp = $derived(d.since ? new Date().getFullYear() - d.since : 0);
  const spec = $derived(d.specs[0] ?? d.role);
  const more = $derived(d.specs.slice(1));
  // Surname on its own line, given names under it: every card gets the same two-line name.
  const surname = $derived(d.name.split(' ')[0]);
  const given = $derived(d.name.split(' ').slice(1).join(' '));
</script>

<article class="dc" aria-labelledby={`dc-n-${d.id}`}>
  <div class="dc-photo">
    {#if d.photo}<img src={d.photo} alt="" loading={eager ? 'eager' : 'lazy'} width="360" height="400" />{:else}<span class="dc-initials" aria-hidden="true">{d.initials}</span>{/if}
  </div>

  <div class="dc-top">
    {#if d.rating}
      <a class="dc-rate" href={d.reviewsHref ?? `${reviewsUrl}?doctor=${d.id}`}>
        <span class="dc-star" aria-hidden="true">★</span><b>{fmt(d.rating.avg)}</b><span class="c-sr"> из 5, рейтинг врача,</span>
        <span class="dc-rate__n">{d.rating.count} {plural(d.rating.count, 'отзыв', 'отзыва', 'отзывов')}</span>
      </a>
    {:else if d.clinicRating}
      <!-- Nobody has written about this doctor yet: the clinic's own rating, and it says so. -->
      <a class="dc-rate dc-rate--clinic" href={reviewsUrl}>
        <span class="dc-star" aria-hidden="true">★</span><b>{fmt(d.clinicRating)}</b><span class="c-sr"> из 5,</span>
        <span class="dc-rate__n">рейтинг клиники</span>
      </a>
    {/if}
    {#if d.kids}<span class="dc-tag dc-tag--kids">Детский врач</span>{/if}
    {#if d.degree}<span class="dc-tag">{d.degree === 'dmn' ? 'Доктор наук' : 'Кандидат наук'}</span>{/if}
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
      <div><dt>Приём</dt><dd class:dc-none={d.price == null}>{d.price == null ? '—' : d.price === 0 ? 'бесплатно' : `от ${rub(d.price)}`}</dd></div>
    </dl>
    {#if d.addresses[0]}
      <p class="dc-addr">
        <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M8 15s5-4.6 5-8.5A5 5 0 0 0 3 6.5C3 10.4 8 15 8 15Z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" /><circle cx="8" cy="6.5" r="1.8" fill="currentColor" /></svg>
        <span>{d.addressName ?? ADDR[d.addresses[0]] ?? d.addresses[0]}{#if d.addresses.length > 1}{' '}и ещё {d.addresses.length - 1}{/if}</span>
      </p>
    {/if}
  </div>

  {#if slots?.times.length}
    <div class="dc-slots">
      <p class="dc-slots__t">Свободно <b>{slots.day}</b></p>
      <ul class="dc-slots__list">
        {#each slots.times as s}<li><a class="dc-slot" href={s.href}>{s.t}<span class="c-sr">, {slots.day}, записаться к врачу {d.name}</span></a></li>{/each}
      </ul>
    </div>
  {/if}

  <a class="c-btn c-btn--primary dc-cta" href={`${d.href}#booking`} data-booking data-doctor={d.id}>
    <span>Записаться</span><span class="c-sr"> к врачу {d.name}</span>
  </a>
</article>

<style>
  .dc { --pad: 8px; position: relative; container-type: inline-size; height: 100%; display: grid; grid-template-rows: auto auto 1fr auto auto; min-width: 0; padding: var(--pad); border-radius: var(--c-r-card); background: var(--c-surface); transition: box-shadow 0.2s ease-out; }
  .dc-photo { position: relative; display: grid; place-items: center; aspect-ratio: 1 / 1.06; overflow: hidden; border-radius: 12px; background: linear-gradient(170deg, #e3e9fb, #f3f5fc); }
  .dc-photo img { width: 100%; height: 100%; object-fit: cover; object-position: 50% 12%; }
  .dc-initials { font-size: clamp(2rem, 14cqw, 3rem); font-weight: 600; letter-spacing: -0.03em; color: var(--c-deep); }

  .dc-top { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 6px; min-height: 32px; padding: 10px 8px 0; }
  .dc-tag { padding: 5px 9px; border-radius: 8px; background: var(--c-brand-soft); color: var(--c-deep); font-size: 0.75rem; font-weight: 600; line-height: 1.2; }
  .dc-tag--kids { background: var(--c-accent-soft); color: var(--c-accent-ink); }
  .dc-rate { position: relative; z-index: 2; display: inline-flex; align-items: center; gap: 5px; max-width: 100%; min-height: 28px; margin-inline-end: 4px; color: var(--c-ink); font-size: 0.875rem; line-height: 1.2; text-decoration: none; white-space: nowrap; }
  .dc-rate b { font-weight: 600; font-variant-numeric: tabular-nums; }
  .dc-rate__n { color: var(--c-muted); overflow: hidden; text-overflow: ellipsis; }
  .dc-star { color: var(--c-accent); }

  .dc-body { display: grid; grid-template-columns: minmax(0, 1fr); align-content: start; gap: 4px; min-width: 0; padding: 6px 8px 14px; }
  /* The surname set large, given names quieter beneath it. A name is never cut: a long one takes one more line. */
  .dc-name { display: grid; grid-template-columns: minmax(0, 1fr); line-height: 1.25; }
  .dc-name__s, .dc-name__g { display: block; overflow-wrap: break-word; }
  .dc-name__s { font-size: 1.1875rem; font-weight: 600; letter-spacing: -0.015em; }
  .dc-name__g { font-size: 1rem; font-weight: 500; letter-spacing: 0; }
  .dc-name a { color: var(--c-ink); text-decoration: none; }
  .dc-name a::after { content: ''; position: absolute; inset: 0; border-radius: var(--c-r-card); z-index: 0; }
  .dc-name a:focus-visible { outline: none; }
  .dc-name a:focus-visible::after { outline: 3px solid var(--c-focus); outline-offset: 3px; }
  .dc-spec { display: flex; align-items: center; gap: 6px; height: 1.5em; margin: 2px 0 0; color: var(--c-muted); font-size: 0.9375rem; line-height: 1.35; }
  .dc-spec > span:first-child { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .dc-more { flex: none; padding: 0 7px; line-height: 1.5; border-radius: 6px; background: var(--c-brand-soft); color: var(--c-deep); font-size: 0.75rem; font-weight: 600; font-variant-numeric: tabular-nums; }

  /* The two figures a patient compares between cards. */
  .dc-facts { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: 10px; margin: 10px 0 0; }
  .dc-facts div { display: grid; gap: 1px; min-width: 0; }
  .dc-facts dt { color: var(--c-muted); font-size: 0.8125rem; }
  .dc-facts dd { margin: 0; font-size: 1rem; font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .dc-facts dd.dc-none { color: var(--c-muted); font-weight: 500; }
  .dc-addr { display: flex; align-items: center; gap: 5px; margin: 6px 0 0; color: var(--c-muted); font-size: 0.875rem; }
  .dc-addr svg { flex: none; color: var(--c-brand); }
  .dc-addr > span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

  /* Nearest times: each one opens booking with that slot already picked. */
  .dc-slots { display: grid; gap: 6px; padding: 0 8px 12px; }
  .dc-slots__t { margin: 0; font-size: 0.8125rem; color: var(--c-muted); }
  .dc-slots__t b { color: var(--c-ink); font-weight: 600; }
  .dc-slots__list { list-style: none; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; }
  .dc-slot { position: relative; z-index: 1; display: grid; place-items: center; min-height: 40px; border-radius: 10px; background: var(--c-brand-soft); color: var(--c-deep); font-size: 0.9375rem; font-weight: 600; font-variant-numeric: tabular-nums; text-decoration: none; transition: background-color 0.15s ease-out, color 0.15s ease-out; }
  .dc-cta { position: relative; z-index: 1; width: 100%; }

  @media (hover: hover) {
    .dc:hover { box-shadow: var(--c-shadow); }
    .dc:hover .dc-name a { color: var(--c-brand); }
    .dc-slot:hover { background: var(--c-brand); color: #fff; }
    a.dc-rate:hover .dc-rate__n { color: var(--c-brand); text-decoration: underline; }
  }

  /* Narrow cards (two in a row on a phone). */
  @container (max-width: 200px) {
    .dc-top { gap: 2px 4px; padding: 8px 4px 0; } .dc-rate { font-size: 0.8125rem; gap: 4px; }
    .dc-tag { padding: 4px 7px; font-size: 0.6875rem; }
    .dc-body { padding: 4px 4px 12px; gap: 2px; }
    .dc-name__s { font-size: 1.0625rem; } .dc-name__g { font-size: 0.875rem; } .dc-spec { font-size: 0.8125rem; }
    /* Each given name on its own line in every narrow card, so the figures of two neighbours stay level. */
    .dc-name__g { width: min-content; max-width: 100%; }
    .dc-facts { gap: 6px; margin-top: 6px; } .dc-facts dt { font-size: 0.75rem; } .dc-facts dd { font-size: 0.875rem; }
    .dc-addr { font-size: 0.8125rem; }
    .dc-slots { padding: 0 2px 8px; gap: 5px; } .dc-slots__t { font-size: 0.75rem; } .dc-slots__list { gap: 4px; } .dc-slot { font-size: 0.8125rem; }
    .dc-cta { padding-inline: 6px; min-height: 46px; }
  }
  @media (max-width: 640px) { .dc { --pad: 6px; border-radius: 16px; } .dc-photo { border-radius: 10px; } }
  /* One card per row on the narrowest phones: a lower photo so the list stays short. */
  @media (max-width: 359px) { @container (min-width: 240px) { .dc-photo { aspect-ratio: 4 / 3.3; } .dc-photo img { object-position: 50% 10%; } } }
</style>
