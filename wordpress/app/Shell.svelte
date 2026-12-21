<script>
  // Shell of the WordPress pages: utility line, sticky header, menu, footer and the bottom bar on phones.
  // The same markup as astro/src/site/Layout.astro; `page` marks the current section like Layout's `page` prop.
  // `d` is the site content edited on the «Новая главная» admin page (links, phone, addresses, footer).
  import { onMount } from 'svelte';

  let { d, media, page, children } = $props();
  const L = $derived(d.links);
  const nav = $derived([
    { href: L.doctors, label: 'Специалисты', key: 'doctors' }, { href: L.services, label: 'Отделения', key: 'services' }, { href: L.prices, label: 'Услуги и цены', key: 'prices' },
    { href: L.labs, label: 'Анализы', key: 'labs' }, { href: L.reviews, label: 'Отзывы', key: 'reviews' }, { href: L.contacts, label: 'Контакты', key: 'contacts' },
  ]);
  const extra = $derived([
    { href: L.scan, label: 'МРТ и КТ', key: 'scan' }, { href: L.offers, label: 'Акции', key: '' }, { href: L.patients, label: 'Пациентам', key: '' }, { href: L.results, label: 'Результаты анализов', key: '' },
  ]);
  const cur = (k) => (k && k === page ? 'page' : undefined);
  const openAddrs = $derived(d.addresses.filter((a) => a.hours));
  const footAddrs = $derived(d.addresses.filter((a) => a.phone));
  const tel = (p) => `tel:${p.replace(/[^+\d]/g, '')}`;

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
    <ul>{#each extra as x (x.label)}<li><a href={x.href} aria-current={cur(x.key)}>{x.label}</a></li>{/each}</ul>
  </div>
</div>
<header class="c-header" data-header>
  <div class="c-wrap c-header__row">
    <a class="c-logo" href={L.home}>
      <img src={`${media}/brand/logo-imidzhlab.png`} width="480" height="107" alt="ИмиджЛаб, медицинский центр, на главную" />
    </a>
    <nav class="c-nav" aria-label="Основные разделы">
      <ul>{#each nav as n (n.label)}<li><a href={n.href} aria-current={cur(n.key)}>{n.label}</a></li>{/each}</ul>
    </nav>
    <div class="c-header__actions">
      <a class="c-call" href={d.phoneHref} data-hours><b>{d.phone}</b><span class="c-call__st">{d.hoursText}</span></a>
      <a class="c-btn c-btn--primary" href={L.doctors}>Записаться</a>
      <button class="c-burger" type="button" data-menu-toggle aria-expanded="false" aria-controls="c-menu" aria-label="Открыть меню"><i></i><i></i></button>
    </div>
  </div>
  <div class="c-menu" id="c-menu" data-open="false" inert>
    <nav aria-label="Меню">
      <ul>{#each nav as n (n.label)}<li><a href={n.href} aria-current={cur(n.key)}>{n.label}</a></li>{/each}</ul>
      <ul class="c-menu__more">{#each extra as x (x.label)}<li><a href={x.href} aria-current={cur(x.key)}>{x.label}</a></li>{/each}</ul>
    </nav>
    <div class="c-menu__foot">
      <a class="c-call" href={d.phoneHref} data-hours><b>{d.phone}</b><span class="c-call__st">{d.hoursText}</span></a>
      <a class="c-btn c-btn--primary" href={L.doctors}>Записаться к врачу</a>
    </div>
  </div>
</header>
<div class="c-scrim" aria-hidden="true"></div>

<main id="main">
  {@render children()}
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
  <a href={L.home} aria-current={cur('home')}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z" /></svg><span>Главная</span></a>
  <a href={L.doctors} aria-current={cur('doctors')}><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.6" /><path d="M5 20c.6-3.6 3.4-6 7-6s6.4 2.4 7 6" /></svg><span>Врачи</span></a>
  <a href={L.prices} aria-current={cur('prices')}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 20V4h4.8a4.2 4.2 0 0 1 0 8.4H7M7 16h7.5" /></svg><span>Цены</span></a>
  <a href={d.phoneHref} aria-label={`Позвонить: ${d.phone}`}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.2 4H5a1 1 0 0 0-1 1.1A16 16 0 0 0 18.9 20a1 1 0 0 0 1.1-1v-3.2l-4.2-1.4-1.9 1.9a12 12 0 0 1-6.2-6.2l1.9-1.9z" /></svg><span>Позвонить</span></a>
  <button type="button" data-menu-toggle aria-expanded="false" aria-controls="c-menu"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg><span>Меню</span></button>
</nav>

<style>
  /* Verbox chat (WordPress footer code): on phones its «Задать вопрос» button and its greeting popup sit on the bottom bar.
     Verbox pins them with `!important` (`#supportTrigger { bottom: 0 }`, `.popup-notification { bottom: 1em }`), so these selectors are more specific. */
  @media (max-width: 760px) {
    :global(body.c-body > .online-chat-root-Verbox #supportTrigger) { bottom: calc(var(--c-bar-h) + env(safe-area-inset-bottom) + 8px) !important; }
    :global(body.c-body > .online-chat-root-Verbox .popup-notification) { bottom: calc(var(--c-bar-h) + env(safe-area-inset-bottom) + 8px) !important; }
    :global(body.c-body:has(#c-menu[data-open='true']) > .online-chat-root-Verbox #supportTrigger) { visibility: hidden; }
  }
</style>
