<script>
  // WordPress home page: the same markup as astro/src/pages/index.astro; the header and footer are Shell.svelte (Layout.astro).
  // Rendered on the server by PHP (translated from this component) and hydrated in the browser.
  // `d` is the home page data from the plugin (the seed is astro/dist/wp-home.json).
  import Shell from './Shell.svelte';
  import Stories from '../../astro/src/site/Stories.svelte';
  import HeroSlides from '../../astro/src/site/HeroSlides.svelte';
  import BodyScan from '../../astro/src/site/BodyScan.svelte';
  import BeforeAfter from '../../astro/src/site/BeforeAfter.svelte';
  import DocCard from '../../astro/src/site/DocCard.svelte';

  let { d, media } = $props();
  const L = $derived(d.links);
  const openAddrs = $derived(d.addresses.filter((a) => a.hours));
  const tel = (p) => `tel:${p.replace(/[^+\d]/g, '')}`;
  const route = (t) => `https://yandex.ru/maps/?text=${encodeURIComponent('Нижний Новгород, ' + t)}`;

</script>

<Shell {d} {media} page="home">
  <section class="c-wrap h-top" aria-label="Главное">
    <Stories stories={d.stories} />
    <div class="h-hero">
      <HeroSlides slides={d.slides} imgBase={`${media}/img`} />
      <form class="h-book c-card" action={L.doctors} method="get" aria-labelledby="h-book-t">
        <h2 id="h-book-t" class="h-book__t">Запись на приём</h2>
        <fieldset class="h-seg">
          <legend class="c-sr">Кому нужен врач</legend>
          <label><input type="radio" name="who" value="adults" checked /><span>Взрослому</span></label>
          <label><input type="radio" name="who" value="kids" /><span>Ребёнку</span></label>
        </fieldset>
        <label class="h-f"><span>Специальность</span>
          <select name="spec"><option value="">Любая</option>{#each d.booking.specs as s (s)}<option value={s}>{s}</option>{/each}</select></label>
        <label class="h-f"><span>Клиника</span>
          <select name="address"><option value="">Любая</option>{#each d.booking.addresses as a (a.id)}<option value={a.id}>{a.title}</option>{/each}</select></label>
        <button class="c-btn c-btn--primary c-btn--big" type="submit">Показать врачей</button>
        <p class="h-book__tel">Или по телефону <a class="c-num" href={d.phoneHref}>{d.phone}</a></p>
      </form>
    </div>
    <ul class="h-quick">
      {#each d.quick as q (q.t)}<li><a href={q.href}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={q.icon} /></svg><span><b>{q.t}</b><small>{q.s}</small></span></a></li>{/each}
    </ul>
  </section>

  <section class="h-sec h-scan" id="mri-ct" aria-labelledby="h-scan-t">
    <div class="c-wrap">
      <div class="h-center">
        <h2 id="h-scan-t" class="c-h1">{d.scan.title}</h2>
      </div>
      <BodyScan zones={d.scan.zones} moreHref={d.scan.moreHref} bookHref={d.scan.bookHref} imgBase={`${media}/img`} />
    </div>
  </section>

  <section class="h-sec" aria-labelledby="h-cmp-t">
    <div class="c-wrap h-cmp">
      <div class="h-cmp__l">
        <h2 id="h-cmp-t" class="c-h2">{d.compare.title}</h2>
        <p class="c-muted">{d.compare.text}</p>
        <a class="c-btn c-btn--line" href={L.scan}>Цены и подготовка</a>
      </div>
      <div class="cmp c-card">
        <table>
          <caption class="c-sr">Сравнение МРТ и КТ</caption>
          <thead><tr><td></td><th scope="col" class="cmp-mri">МРТ</th><th scope="col" class="cmp-ct">КТ</th></tr></thead>
          <tbody>{#each d.compare.rows as [k, a, b] (k)}<tr><th scope="row">{k}</th><td>{a}</td><td>{b}</td></tr>{/each}</tbody>
        </table>
      </div>
    </div>
  </section>

  <section class="h-sec" aria-labelledby="h-dep-t">
    <div class="c-wrap">
      <div class="c-sechead"><h2 id="h-dep-t" class="c-h2">Отделения клиники</h2><a href={L.services}>Чем занимается каждое</a></div>
      <ul class="h-deps">
        {#each d.depts as dp (dp.id)}<li><a href={dp.href}>{#if dp.icon}<img src={dp.icon} width="72" height="72" alt="" loading="lazy" decoding="async" />{/if}<span>{dp.name}</span></a></li>{/each}
      </ul>
    </div>
  </section>

  <section class="h-sec" aria-labelledby="h-doc-t">
    <div class="c-wrap">
      <div class="c-sechead"><h2 id="h-doc-t" class="c-h2">Врачи</h2><a href={L.doctors}>{d.doctors.totalText}</a></div>
      <div class="h-docs c-rail">{#each d.doctors.list as doc (doc.id)}<DocCard d={doc} reviewsUrl={L.reviews} />{/each}</div>
    </div>
  </section>

  <section class="h-sec" aria-labelledby="h-ba-t">
    <div class="c-wrap">
      <div class="c-sechead"><div><h2 id="h-ba-t" class="c-h2">До и после</h2><p>Двигайте границу, чтобы сравнить.</p></div></div>
      <BeforeAfter cases={d.cases} base={media} />
    </div>
  </section>

  <section class="h-sec" aria-labelledby="h-rev-t">
    <div class="c-wrap">
      <div class="c-sechead"><h2 id="h-rev-t" class="c-h2">Отзывы пациентов</h2><a href={L.reviews}>Все отзывы</a></div>
      <div class="h-rev c-rail">
        <div class="h-rate">
          <p class="h-rate__n c-num">{d.reviews.avgText}</p>
          <span class="c-stars" style={`--size:22px;--v:${d.reviews.avg / 5}`} role="img" aria-label={`${d.reviews.avgText} из 5`}></span>
          <p>{d.reviews.countText}</p>
          {#if d.reviews.note}<p class="c-note">{d.reviews.note}</p>{/if}
        </div>
        {#each d.reviews.quotes as r, i (i)}
          <figure class="h-q">
            <figcaption><b>{r.name}</b><span class="c-stars" style={`--v:${r.rating / 5}`} role="img" aria-label={`Оценка ${r.rating} из 5`}></span><time datetime={r.date}>{r.dateText}</time></figcaption>
            <blockquote>{r.text}</blockquote>
            {#if r.doctor}<a href={r.doctor.href}>{r.doctor.name}</a>{/if}
          </figure>
        {/each}
      </div>
    </div>
  </section>

  <section class="h-sec" aria-labelledby="h-addr-t">
    <div class="c-wrap">
      <div class="c-sechead"><h2 id="h-addr-t" class="c-h2">Где мы находимся</h2><a href={L.contacts}>Все адреса</a></div>
      <ul class="h-addr">
        {#each openAddrs as a (a.id)}
          <li>
            <h3 class="c-h3">{a.title}</h3>
            <p class="c-muted">{a.hours}{a.note && `. ${a.note}`}</p>
            <div class="h-addr__a">
              <a class="c-btn c-btn--soft c-num" href={tel(a.phone)}>{a.phone}</a>
              <a class="c-btn c-btn--line" href={route(a.title)} target="_blank" rel="noopener">Маршрут<span class="c-sr">, откроется Яндекс Карты</span></a>
            </div>
          </li>
        {/each}
      </ul>
    </div>
  </section>
</Shell>

<style>
  /* Copied by hand from astro/src/pages/index.astro and astro/src/site/Compare.astro: keep in step. */
  .h-top { display: grid; gap: 20px; padding-top: 20px; grid-template-columns: minmax(0, 1fr); }
  .h-hero { display: grid; grid-template-columns: minmax(0, 1fr) 340px; gap: 16px; }
  .h-book { display: flex; flex-direction: column; gap: 14px; padding: 24px; box-shadow: none; }
  .h-book__t { font-size: 1.5rem; }
  .h-seg { display: grid; grid-template-columns: 1fr 1fr; gap: 4px; margin: 0; padding: 4px; border: 0; border-radius: 14px; background: var(--c-bg); }
  .h-seg label { position: relative; cursor: pointer; }
  .h-seg input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: pointer; }
  .h-seg span { display: grid; place-items: center; min-height: 44px; border-radius: 10px; font-weight: 500; transition: background-color 0.15s ease-out; }
  .h-seg input:checked + span { background: var(--c-surface); font-weight: 600; box-shadow: 0 1px 3px rgba(13, 19, 51, 0.16); }
  .h-seg input:focus-visible + span { outline: 3px solid var(--c-focus); outline-offset: 2px; }
  .h-f { display: grid; gap: 6px; }
  .h-f span { font-size: 0.9375rem; font-weight: 500; color: var(--c-muted); }
  .h-f select { appearance: none; width: 100%; min-height: 52px; padding: 0 44px 0 16px; border: 1.5px solid var(--c-line-strong); border-radius: var(--c-r-field); background: var(--c-surface) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%2350587a' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E") right 12px center / 22px no-repeat; font-size: 1rem; font-weight: 500; text-overflow: ellipsis; cursor: pointer; }
  .h-book .c-btn { margin-top: auto; }
  .h-book__tel { margin: 0; font-size: 0.9375rem; color: var(--c-muted); text-align: center; }
  .h-book__tel a { font-weight: 600; white-space: nowrap; }

  .h-quick { list-style: none; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; }
  .h-quick a { display: flex; align-items: center; gap: 14px; height: 100%; min-height: 72px; padding: 12px 18px; border-radius: 16px; background: var(--c-surface); color: var(--c-ink); text-decoration: none; transition: box-shadow 0.15s ease-out; }
  .h-quick svg { flex: none; width: 28px; height: 28px; fill: none; stroke: var(--c-brand); stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
  .h-quick span { display: grid; min-width: 0; line-height: 1.3; }
  .h-quick b { font-weight: 600; } .h-quick small { color: var(--c-muted); font-size: 0.875rem; }

  .h-sec { padding-top: var(--c-sec); }
  .h-center { display: grid; justify-items: center; gap: 10px; text-align: center; margin-bottom: clamp(20px, 3vw, 40px); }
  .h-center p { margin: 0; } .h-center b { color: var(--c-ink); font-weight: 600; }
  .h-cmp { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 2fr); gap: 24px 48px; align-items: start; }
  .h-cmp__l { display: grid; gap: 12px; justify-items: start; } .h-cmp__l p { margin: 0 0 8px; }

  .h-deps { list-style: none; display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 12px; }
  .h-deps a { display: grid; align-content: space-between; gap: 14px; height: 100%; min-height: 156px; padding: 16px; border-radius: 16px; background: var(--c-surface); color: var(--c-ink); font-weight: 600; line-height: 1.3; text-decoration: none; hyphens: auto; overflow-wrap: break-word; transition: box-shadow 0.15s ease-out; }
  .h-deps img { width: 64px; height: 64px; object-fit: contain; }
  @media (hover: hover) { .h-deps a:hover, .h-quick a:hover { color: var(--c-brand); box-shadow: inset 0 0 0 1.5px var(--c-brand); } }

  .h-docs { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; }
  .h-rev { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; }
  .h-rate, .h-q { display: flex; flex-direction: column; gap: 12px; margin: 0; padding: 22px; border-radius: var(--c-r-card); background: var(--c-surface); }
  .h-rate p { margin: 0; } .h-rate__n { font-size: 3.25rem; font-weight: 600; letter-spacing: -0.04em; line-height: 1; }
  .h-rate .c-note { margin-top: auto; }
  .h-q figcaption { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 2px 8px; align-items: center; }
  .h-q b { font-weight: 600; } .h-q time { grid-column: 1 / -1; font-size: 0.875rem; color: var(--c-muted); }
  .h-q blockquote { margin: 0; line-height: 1.5; } .h-q a { margin-top: auto; font-size: 0.9375rem; font-weight: 500; }

  .h-addr { list-style: none; display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
  .h-addr li { display: grid; gap: 8px; align-content: start; padding: 24px; border-radius: var(--c-r-card); background: var(--c-surface); }
  .h-addr p { margin: 0; } .h-addr h3 { font-size: 1.375rem; }
  .h-addr__a { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 12px; }

  @media (max-width: 1100px) {
    .h-hero { grid-template-columns: minmax(0, 1fr); }
    .h-book { display: grid; grid-template-columns: 1fr 1fr; } .h-book > * { min-width: 0; }
    .h-book__t { grid-column: 1; align-self: center; } .h-seg { grid-column: 2; }
    .h-book .c-btn { margin: 0; } .h-book__tel { align-self: center; }
    .h-quick { grid-template-columns: 1fr 1fr; } .h-deps { grid-template-columns: repeat(3, minmax(0, 1fr)); }
    .h-docs, .h-rev { grid-template-columns: 1fr 1fr; } .h-cmp { grid-template-columns: minmax(0, 1fr); }
  }
  @media (max-width: 760px) {
    .h-top { gap: 12px; padding-top: 10px; }
    .h-book { display: flex; padding: 20px; }
    .h-quick { gap: 8px; } .h-quick a { flex-direction: column; align-items: flex-start; gap: 8px; padding: 14px; }
    .h-center { justify-items: start; text-align: start; }
    /* Fifteen departments as a compact list, so the block stays within about two screens. */
    .h-deps { grid-template-columns: minmax(0, 1fr); gap: 0; padding: 4px 0 !important; border-radius: var(--c-r-card); background: var(--c-surface); overflow: hidden; }
    .h-deps a { grid-template-columns: 44px minmax(0, 1fr); align-items: center; align-content: center; min-height: 60px; padding: 6px 16px; border-radius: 0; font-weight: 500; }
    .h-deps img { width: 44px; height: 44px; }
    .h-addr { grid-template-columns: minmax(0, 1fr); } .h-addr li { padding: 20px; }
  }
  .cmp { overflow: hidden; }
  .cmp table { width: 100%; border-collapse: collapse; table-layout: fixed; }
  .cmp th, .cmp td { padding: 14px 20px; text-align: start; vertical-align: top; overflow-wrap: break-word; hyphens: auto; }
  .cmp thead th { font-size: 1.25rem; font-weight: 600; }
  .cmp-mri { background: var(--c-brand-soft); color: var(--c-deep); }
  .cmp-ct { background: var(--c-accent-soft); color: var(--c-accent-ink); }
  .cmp tbody th { width: 26%; font-weight: 500; color: var(--c-muted); font-size: 0.9375rem; }
  .cmp tbody td { font-weight: 500; }
  .cmp tbody tr + tr > * { border-top: 1px solid var(--c-line); }
  .cmp tbody tr:last-child td { font-weight: 600; font-variant-numeric: tabular-nums; }
  /* Phones: the parameter goes above its two answers, so nothing gets squeezed. */
  @media (max-width: 640px) {
    .cmp table, .cmp thead, .cmp tbody { display: block; }
    .cmp tr { display: grid; grid-template-columns: 1fr 1fr; }
    .cmp thead td { display: none; }
    .cmp th, .cmp td { padding: 10px 16px; }
    .cmp tbody th { grid-column: 1 / -1; width: auto; padding-bottom: 0; font-size: 0.875rem; }
    .cmp tbody tr + tr > * { border-top: 0; }
    .cmp tbody tr + tr { border-top: 1px solid var(--c-line); }
    .cmp tbody td { padding-top: 2px; font-size: 0.9375rem; line-height: 1.4; }
  }
</style>
