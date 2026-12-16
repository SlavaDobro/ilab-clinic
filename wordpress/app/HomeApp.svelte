<script>
  // WordPress home page: the same markup as astro/src/pages/index.astro inside astro/src/site/Layout.astro.
  // Rendered on the server by PHP (translated from this component) and hydrated in the browser.
  // `d` is the home page data from the plugin (the seed is astro/dist/wp-home.json).
  import { onMount } from 'svelte';
  import Stories from '../../astro/src/site/Stories.svelte';
  import HeroSlides from '../../astro/src/site/HeroSlides.svelte';
  import BodyScan from '../../astro/src/site/BodyScan.svelte';
  import BeforeAfter from '../../astro/src/site/BeforeAfter.svelte';
  import DocCard from '../../astro/src/site/DocCard.svelte';

  let { d, media } = $props();
  const L = $derived(d.links);
  const nav = $derived([
    { href: L.doctors, label: 'Специалисты' }, { href: L.services, label: 'Отделения' }, { href: L.prices, label: 'Услуги и цены' },
    { href: L.labs, label: 'Анализы' }, { href: L.reviews, label: 'Отзывы' }, { href: L.contacts, label: 'Контакты' },
  ]);
  const extra = $derived([
    { href: L.scan, label: 'МРТ и КТ' }, { href: L.offers, label: 'Акции' }, { href: L.patients, label: 'Пациентам' }, { href: L.results, label: 'Результаты анализов' },
  ]);
  const openAddrs = $derived(d.addresses.filter((a) => a.hours));
  const footAddrs = $derived(d.addresses.filter((a) => a.phone));
  const tel = (p) => `tel:${p.replace(/[^+\d]/g, '')}`;
  const route = (t) => `https://yandex.ru/maps/?text=${encodeURIComponent('Нижний Новгород, ' + t)}`;

  onMount(() => {
    // Menu: the burger (tablet) and «Меню» in the bottom bar (phone) share one panel.
    const toggles = [...document.querySelectorAll('[data-menu-toggle]')];
    const menu = document.getElementById('c-menu');
    const off = [];
    const on = (t, e, f, o) => { t.addEventListener(e, f, o); off.push(() => t.removeEventListener(e, f, o)); };
    if (toggles.length && menu) {
      const visible = () => toggles.find((b) => b.offsetParent !== null || getComputedStyle(b.parentElement).position === 'fixed');
      const set = (open) => {
        toggles.forEach((b) => { b.setAttribute('aria-expanded', String(open)); if (b.classList.contains('c-burger')) b.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню'); });
        menu.dataset.open = String(open);
        menu.inert = !open;
      };
      const isOpen = () => menu.dataset.open === 'true';
      toggles.forEach((b) => on(b, 'click', () => set(!isOpen())));
      on(document, 'keydown', (e) => { if (e.key === 'Escape' && isOpen()) { set(false); visible()?.focus(); } });
      on(document, 'pointerdown', (e) => { if (isOpen() && !menu.contains(e.target) && !toggles.some((b) => b.contains(e.target))) set(false); });
      const mq = matchMedia('(min-width: 1141px)');
      on(mq, 'change', () => set(false));
    }
    const header = document.querySelector('[data-header]');
    if (header) {
      const onScroll = () => header.classList.toggle('is-scrolled', header.getBoundingClientRect().top <= 0 && scrollY > 8);
      on(window, 'scroll', onScroll, { passive: true });
      onScroll();
    }
    // Open now? The clinics work daily 8:00–20:00 (Moscow time).
    const clock = new Intl.DateTimeFormat('ru-RU', { timeZone: 'Europe/Moscow', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' });
    const hours = () => {
      const p = Object.fromEntries(clock.formatToParts(new Date()).map((x) => [x.type, x.value]));
      const m = Number(p.hour) * 60 + Number(p.minute);
      const open = m >= 480 && m < 1200;
      const text = open ? 'Открыто до 20:00' : m < 480 ? 'Откроемся в 8:00' : 'Откроемся завтра в 8:00';
      document.querySelectorAll('[data-hours]').forEach((el) => { el.dataset.state = open ? 'open' : 'closed'; const st = el.querySelector('.c-call__st'); if (st) st.textContent = text; });
    };
    hours();
    const t = setInterval(hours, 60_000);
    return () => { clearInterval(t); off.forEach((f) => f()); };
  });
</script>

<a class="c-skip" href="#main">Перейти к содержимому</a>
<div class="c-top">
  <div class="c-wrap c-top__in">
    <ul>{#each openAddrs as a (a.id)}<li><a href={`${L.contacts}#addr-${a.id}`}>{a.title}</a></li>{/each}</ul>
    <ul>{#each extra as x (x.label)}<li><a href={x.href}>{x.label}</a></li>{/each}</ul>
  </div>
</div>
<header class="c-header" data-header>
  <div class="c-wrap c-header__row">
    <a class="c-logo" href={L.home}>
      <img src={`${media}/brand/logo-imidzhlab.png`} width="480" height="107" alt="ИмиджЛаб, медицинский центр, на главную" />
    </a>
    <nav class="c-nav" aria-label="Основные разделы">
      <ul>{#each nav as n (n.label)}<li><a href={n.href}>{n.label}</a></li>{/each}</ul>
    </nav>
    <div class="c-header__actions">
      <a class="c-call" href={d.phoneHref} data-hours><b>{d.phone}</b><span class="c-call__st">{d.hoursText}</span></a>
      <a class="c-btn c-btn--primary" href={L.doctors}>Записаться</a>
      <button class="c-burger" type="button" data-menu-toggle aria-expanded="false" aria-controls="c-menu" aria-label="Открыть меню"><i></i><i></i></button>
    </div>
  </div>
  <div class="c-menu" id="c-menu" data-open="false" inert>
    <nav aria-label="Меню">
      <ul>{#each nav as n (n.label)}<li><a href={n.href}>{n.label}</a></li>{/each}</ul>
      <ul class="c-menu__more">{#each extra as x (x.label)}<li><a href={x.href}>{x.label}</a></li>{/each}</ul>
    </nav>
    <div class="c-menu__foot">
      <a class="c-call" href={d.phoneHref} data-hours><b>{d.phone}</b><span class="c-call__st">{d.hoursText}</span></a>
      <a class="c-btn c-btn--primary" href={L.doctors}>Записаться к врачу</a>
    </div>
  </div>
</header>
<div class="c-scrim" aria-hidden="true"></div>

<main id="main">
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
</main>

<footer class="c-footer">
  <div class="c-wrap">
    <div class="c-footer__grid">
      <section aria-labelledby="cf-addr">
        <h2 id="cf-addr">Адреса</h2>
        <ul>{#each footAddrs as a (a.id)}<li class="c-footer__addr"><b>{a.title}</b><a href={tel(a.phone)}>{a.phone}</a>{#if a.hours}<span>{a.hours}</span>{/if}</li>{/each}</ul>
      </section>
      <nav aria-labelledby="cf-pat">
        <h2 id="cf-pat">Пациентам</h2>
        <ul>
          <li><a href={L.services}>Отделения</a></li>
          <li><a href={L.prices}>Услуги и цены</a></li>
          <li><a href={L.labs}>Анализы</a></li>
          <li><a href={L.scan}>МРТ и КТ</a></li>
          <li><a href={L.results}>Результаты анализов в личном кабинете</a></li>
          <li><a href={L.online}>Онлайн-консультация</a></li>
          <li><a href={`${L.scan}#prep`}>Как подготовиться к МРТ и КТ</a></li>
          <li><a href={L.offers}>Акции</a></li>
        </ul>
      </nav>
      <nav aria-labelledby="cf-doc">
        <h2 id="cf-doc">Документы</h2>
        <ul>
          <li><a href={L.patients}>Сведения о медицинской организации</a></li>
          <li><a href={L.licenses}>Лицензии</a></li>
          <li><a href={L.policy}>Политика конфиденциальности</a></li>
        </ul>
      </nav>
      {#if d.socials.some((s) => s.href)}
        <section aria-labelledby="cf-msg">
          <h2 id="cf-msg">Написать нам</h2>
          <ul>{#each d.socials.filter((s) => s.href) as s (s.label)}<li><a href={s.href}>{s.label}</a></li>{/each}</ul>
        </section>
      {/if}
    </div>
    <div class="c-footer__legal">
      <p class="c-footer__warn">{d.legal.warn}</p>
      <p>{d.legal.org}</p>
    </div>
  </div>
</footer>

<!-- Phones: the five things people come for, under the thumb. -->
<nav class="c-bar" aria-label="Быстрые действия">
  <a href={L.home} aria-current="page"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z" /></svg><span>Главная</span></a>
  <a href={L.doctors}><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.6" /><path d="M5 20c.6-3.6 3.4-6 7-6s6.4 2.4 7 6" /></svg><span>Врачи</span></a>
  <a href={L.prices}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 20V4h4.8a4.2 4.2 0 0 1 0 8.4H7M7 16h7.5" /></svg><span>Цены</span></a>
  <a href={d.phoneHref} aria-label={`Позвонить: ${d.phone}`}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.2 4H5a1 1 0 0 0-1 1.1A16 16 0 0 0 18.9 20a1 1 0 0 0 1.1-1v-3.2l-4.2-1.4-1.9 1.9a12 12 0 0 1-6.2-6.2l1.9-1.9z" /></svg><span>Позвонить</span></a>
  <button type="button" data-menu-toggle aria-expanded="false" aria-controls="c-menu"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg><span>Меню</span></button>
</nav>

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

  /* Verbox chat (WordPress footer code): on phones its «Задать вопрос» button and its greeting popup sit on the bottom bar.
     Verbox pins them with `!important` (`#supportTrigger { bottom: 0 }`, `.popup-notification { bottom: 1em }`), so these selectors are more specific. */
  @media (max-width: 760px) {
    :global(body.c-body > .online-chat-root-Verbox #supportTrigger) { bottom: calc(var(--c-bar-h) + env(safe-area-inset-bottom) + 8px) !important; }
    :global(body.c-body > .online-chat-root-Verbox .popup-notification) { bottom: calc(var(--c-bar-h) + env(safe-area-inset-bottom) + 8px) !important; }
    :global(body.c-body:has(#c-menu[data-open='true']) > .online-chat-root-Verbox #supportTrigger) { visibility: hidden; }
  }
</style>
