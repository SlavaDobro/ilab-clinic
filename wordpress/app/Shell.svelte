<script>
  // Shell of the WordPress pages: utility line, the panel for the visually impaired, sticky header, menu, footer, the bottom bar on phones
  // and the booking window. The same markup and scripts as astro/src/site/Layout.astro and Vision.astro; `page` marks the current section.
  // `d` is the site content edited on the «Новая главная» admin page (links, phone, addresses, footer).
  import { onMount } from 'svelte';
  import { rails } from '../../astro/src/site/rail';

  let { d, media, page, children } = $props();
  const L = $derived(d.links);
  const nav = $derived([
    { href: L.doctors, label: 'Специалисты', key: 'doctors' }, { href: L.services, label: 'Отделения', key: 'services' }, { href: L.prices, label: 'Цены', key: 'prices' },
    { href: L.labs, label: 'Анализы', key: 'labs' }, { href: L.reviews, label: 'Отзывы', key: 'reviews' }, { href: L.contacts, label: 'Контакты', key: 'contacts' },
  ]);
  const extra = $derived([
    { href: L.scan, label: 'МРТ и КТ', key: 'scan' }, { href: L.offers, label: 'Акции', key: '' }, { href: L.patients, label: 'Пациентам', key: '' }, { href: L.results, label: 'Результаты анализов', key: '' },
  ]);
  const cur = (k) => (k && k === page ? 'page' : undefined);
  const topAddrs = $derived(d.addresses.filter((a) => a.main));
  const footAddrs = $derived([
    { id: 'lab', title: d.footer.labTitle, list: d.addresses.filter((a) => !a.dental && a.phone) },
    { id: 'dent', title: d.footer.dentTitle, list: d.addresses.filter((a) => a.dental && a.phone) },
  ].filter((g) => g.list.length));
  const socials = $derived(d.socials.filter((s) => s.href));
  const tel = (p) => `tel:${p.replace(/[^+\d]/g, '')}`;
  const host = (u) => u.replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  const vision = [
    { key: 'size', label: 'Размер текста', opts: [['1', 'А', 'обычный'], ['2', 'А', 'крупный'], ['3', 'А', 'очень крупный']] },
    { key: 'color', label: 'Цвета', opts: [['wb', 'Ц', 'чёрный текст на белом'], ['bw', 'Ц', 'белый текст на чёрном'], ['blue', 'Ц', 'тёмно-синий текст на голубом']] },
    { key: 'gap', label: 'Интервалы', opts: [['1', 'Обычные', ''], ['2', 'Большие', '']] },
    { key: 'img', label: 'Картинки', opts: [['on', 'Есть', ''], ['off', 'Скрыть', '']] },
  ];

  onMount(() => {
    const off = [rails()];
    const on = (t, e, f, o) => { if (!t) return; t.addEventListener(e, f, o); off.push(() => t.removeEventListener(e, f, o)); };
    // Booking window of the clinic: the frame loads only when somebody opens it.
    const res = document.getElementById('c-res');
    on(document, 'click', (e) => {
      const a = e.target.closest('a[data-reserve]');
      // Инфоклиника lets only https://ilab-clinic.ru frame it (CSP frame-ancestors); on any other address the link opens a new tab.
      if (!a || !res || location.hostname !== 'ilab-clinic.ru' || a.hostname !== 'lk.ilab-clinic.ru' || e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault();
      const body = res.querySelector('[data-res-body]');
      if (body.firstChild?.src !== a.href) {
        const f = document.createElement('iframe');
        f.src = a.href; f.title = 'Онлайн-запись на приём в клинику ИмиджЛаб'; f.allow = 'camera; microphone';
        body.replaceChildren(f);
      }
      res.showModal();
    });
    on(res, 'click', (e) => { if (e.target === res || e.target.closest('[data-res-close]')) res.close(); });

    // Menu: the burger (tablet) and «Меню» in the bottom bar (phone) share one panel.
    const toggles = [...document.querySelectorAll('[data-menu-toggle]')];
    const menu = document.getElementById('c-menu');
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
      on(matchMedia('(min-width: 1260px)'), 'change', () => set(false));
    }

    // «Услуги по ОМС»: a click opens the links, Escape or a click elsewhere closes them (a mouse also opens them on hover, in CSS).
    for (const b of document.querySelectorAll('[data-sub]')) {
      const list = document.getElementById(b.getAttribute('aria-controls'));
      const open = (v) => { b.setAttribute('aria-expanded', String(v)); list.dataset.open = String(v); };
      on(b, 'click', () => open(b.getAttribute('aria-expanded') !== 'true'));
      on(document, 'keydown', (e) => { if (e.key === 'Escape' && b.getAttribute('aria-expanded') === 'true') { open(false); b.focus(); } });
      on(document, 'pointerdown', (e) => { if (!b.parentElement.contains(e.target)) open(false); });
      on(b.parentElement, 'focusout', (e) => { if (!b.parentElement.contains(e.relatedTarget)) open(false); });
    }

    const header = document.querySelector('[data-header]');
    if (header) {
      const onScroll = () => header.classList.toggle('is-scrolled', header.getBoundingClientRect().top <= 0 && scrollY > 8);
      on(window, 'scroll', onScroll, { passive: true });
      onScroll();
    }

    // Footer lists fold on phones (c.css shows the buttons only there); without scripts <noscript> in the head keeps them open.
    document.querySelectorAll('[data-fold]').forEach((b) => on(b, 'click', () => {
      const v = b.getAttribute('aria-expanded') !== 'true';
      b.setAttribute('aria-expanded', String(v)); b.closest('.c-fold').dataset.open = String(v);
    }));

    // Version for the visually impaired: the choice is kept in localStorage and set on <html> before the first paint (templates/page.php).
    const KEY = 'ilab-vision', DEF = { size: '2', color: 'wb', gap: '1', img: 'on' };
    const root = document.documentElement, panel = document.getElementById('vi-panel'), openers = [...document.querySelectorAll('[data-vi-open]')];
    const read = () => { try { const s = localStorage.getItem(KEY); return s ? { ...DEF, ...JSON.parse(s) } : null; } catch { return null; } };
    const save = (s) => { try { if (s) localStorage.setItem(KEY, JSON.stringify(s)); else localStorage.removeItem(KEY); } catch { /* private mode: the choice lives until the page is left */ } };
    let state = read();
    const apply = () => {
      if (state) { root.dataset.vi = 'on'; for (const k of Object.keys(DEF)) root.setAttribute(`data-vi-${k}`, state[k]); }
      else { delete root.dataset.vi; for (const k of Object.keys(DEF)) root.removeAttribute(`data-vi-${k}`); }
      panel.hidden = !state;
      openers.forEach((b) => b.setAttribute('aria-pressed', String(!!state)));
      panel.querySelectorAll('[data-vi-key]').forEach((b) => b.setAttribute('aria-pressed', String(!!state && state[b.dataset.viKey] === b.dataset.viVal)));
      dispatchEvent(new Event('resize'));
    };
    const setVision = (s) => { state = s; save(s); apply(); };
    openers.forEach((b) => on(b, 'click', () => {
      if (state) { setVision(null); return; }
      setVision({ ...DEF });
      scrollTo({ top: 0, behavior: 'instant' });
      panel.querySelector('[data-vi-key="size"][aria-pressed="true"]')?.focus();
    }));
    on(panel, 'click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.hasAttribute('data-vi-off')) { setVision(null); openers.find((x) => x.offsetParent !== null)?.focus(); return; }
      if (state && b.dataset.viKey) setVision({ ...state, [b.dataset.viKey]: b.dataset.viVal });
    });
    apply();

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

{#snippet eye()}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" /><circle cx="12" cy="12" r="3" /></svg>{/snippet}
{#snippet chevron()}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 10 5 5 5-5" /></svg>{/snippet}
{#snippet navItems(list)}{#each list as n (n.label)}<li><a href={n.href} aria-current={cur(n.key)}>{n.label}</a></li>{/each}{/snippet}

<a class="c-skip" href="#main">Перейти к содержимому</a>
<div class="c-top">
  <div class="c-wrap c-top__in">
    <ul>{#each topAddrs as a (a.id)}<li><a href={`${L.contacts}#addr-${a.id}`}>{a.title}</a></li>{/each}</ul>
    <ul class="c-top__more">
      {@render navItems(extra)}
      <li class="c-top__vi"><button type="button" data-vi-open aria-pressed="false" aria-controls="vi-panel">{@render eye()}Версия для слабовидящих</button></li>
    </ul>
  </div>
</div>
<section class="vi" id="vi-panel" aria-label="Версия для слабовидящих" hidden>
  <div class="vi__in c-wrap">
    {#each vision as r (r.key)}
      <div class="vi__row" role="group" aria-label={r.label}>
        <span class="vi__l" aria-hidden="true">{r.label}</span>
        {#each r.opts as [v, t, hint] (v)}<button type="button" class={`vi__b vi__b--${r.key}-${v}`} data-vi-key={r.key} data-vi-val={v} aria-pressed="false" aria-label={hint ? `${r.label}: ${hint}` : undefined}>{t}</button>{/each}
      </div>
    {/each}
    <button type="button" class="vi__b vi__off" data-vi-off>Обычная версия</button>
  </div>
</section>
<header class="c-header" data-header>
  <div class="c-wrap c-header__row">
    <a class="c-logo" href={L.home}>
      <img src={`${media}/brand/logo-imidzhlab.png`} width="480" height="107" alt="ИмиджЛаб, медицинский центр, на главную" />
    </a>
    <nav class="c-nav" aria-label="Основные разделы">
      <ul>
        {@render navItems(nav.slice(0, 2))}
        {#if d.oms.length}
          <li class="c-sub">
            <button type="button" class="c-sub__b" data-sub aria-expanded="false" aria-controls="c-sub-oms">Услуги по ОМС{@render chevron()}</button>
            <ul class="c-sub__list" id="c-sub-oms" data-open="false">{#each d.oms as x, i (i)}<li><a href={x.href}>{x.label}</a></li>{/each}</ul>
          </li>
        {/if}
        {@render navItems(nav.slice(2))}
      </ul>
    </nav>
    <div class="c-header__actions">
      <button class="c-eye" type="button" data-vi-open aria-pressed="false" aria-controls="vi-panel" aria-label="Версия для слабовидящих">{@render eye()}</button>
      <a class="c-call" href={d.phoneHref} data-hours><b>{d.phone}</b><span class="c-call__st">{d.hoursText}</span></a>
      <a class="c-btn c-btn--primary" href={page === 'doctor' ? '#booking' : L.doctors} data-booking>Записаться</a>
      <button class="c-burger" type="button" data-menu-toggle aria-expanded="false" aria-controls="c-menu" aria-label="Открыть меню"><i></i><i></i></button>
    </div>
  </div>
  <div class="c-menu" id="c-menu" data-open="false" inert>
    <nav aria-label="Меню">
      <ul>
        {@render navItems(nav.slice(0, 3))}
        {#each d.oms as x, i (i)}<li><a href={x.href}>{x.label}</a></li>{/each}
        {@render navItems(nav.slice(3))}
      </ul>
      <ul class="c-menu__more">{@render navItems(extra)}</ul>
    </nav>
    <div class="c-menu__foot">
      <a class="c-call" href={d.phoneHref} data-hours><b>{d.phone}</b><span class="c-call__st">{d.hoursText}</span></a>
      <a class="c-btn c-btn--primary" href={L.doctors} data-booking>Записаться к врачу</a>
    </div>
  </div>
</header>
<div class="c-scrim" aria-hidden="true"></div>

<main id="main">
  {@render children()}
</main>

<footer class="c-footer">
  <div class="c-wrap">
    <div class="c-footer__top">
      <div class="c-footer__card">
        <img src={`${media}/brand/logo-imidzhlab.png`} width="480" height="107" alt="ИмиджЛаб" loading="lazy" />
        <p>{d.footer.text}</p>
        <a class="c-call c-footer__tel" href={d.phoneHref} data-hours><b>{d.phone}</b><span class="c-call__st">{d.hoursText}</span></a>
        <div class="c-footer__do">
          <a class="c-btn c-btn--primary" href={L.doctors} data-booking>Записаться к врачу</a>
          <a class="c-btn c-btn--soft" href={L.results}>Результаты анализов</a>
          <button type="button" class="c-btn c-btn--vi" data-vi-open aria-pressed="false" aria-controls="vi-panel">{@render eye()}Версия для слабовидящих</button>
        </div>
      </div>
      <div class="c-footer__main">
        <div class="c-footer__addrs">
          {#each footAddrs as g (g.id)}
            <section class={`c-footer__place c-footer__place--${g.id}`} aria-labelledby={`cf-${g.id}`}>
              <h2 id={`cf-${g.id}`}>{g.title}</h2>
              <ul>{#each g.list as a (a.id)}<li><a class="c-footer__where" href={`${L.contacts}#addr-${a.id}`}>{a.title}</a><a class="c-num" href={tel(a.phone)}>{a.phone}</a></li>{/each}</ul>
            </section>
          {/each}
        </div>
        <div class="c-footer__lists">
          {#each d.footer.lists as g, i (i)}
            <nav class="c-fold" data-open="false" aria-labelledby={`cf-l${i}`}>
              <h2 id={`cf-l${i}`}><span>{g.title}</span><button type="button" data-fold aria-expanded="false" aria-controls={`cf-l${i}-l`}>{g.title}{@render chevron()}</button></h2>
              <div class="c-fold__in" id={`cf-l${i}-l`}><ul>{#each g.items as x, k (k)}<li><a href={x.href}>{x.label}</a></li>{/each}</ul></div>
            </nav>
          {/each}
        </div>
      </div>
    </div>
    {#if d.footer.depts.length}
      <nav class="c-fold c-footer__deps" data-open="false" aria-labelledby="cf-dep">
        <h2 id="cf-dep"><span>Отделения</span><button type="button" data-fold aria-expanded="false" aria-controls="cf-dep-l">Отделения{@render chevron()}</button></h2>
        <div class="c-fold__in" id="cf-dep-l"><ul>{#each d.footer.depts as x, k (k)}<li><a href={x.href}>{x.label}</a></li>{/each}</ul></div>
      </nav>
    {/if}
    {#if d.footer.sites.length}
      <nav class="c-fold c-footer__sites" data-open="false" aria-labelledby="cf-sites">
        <h2 id="cf-sites"><span>Сайты наших клиник</span><button type="button" data-fold aria-expanded="false" aria-controls="cf-sites-l">Сайты наших клиник{@render chevron()}</button></h2>
        <div class="c-fold__in" id="cf-sites-l"><ul>{#each d.footer.sites as x, k (k)}<li><a href={x.href} target="_blank" rel="noopener"><b>{x.label}</b><span>{host(x.href)}</span></a></li>{/each}</ul></div>
      </nav>
    {/if}
    <div class="c-footer__legal">
      <div class="c-footer__note">
        <p class="c-footer__warn">{d.legal.warn}</p>
        <p>{d.legal.org}</p>
        <p><a href={L.policy}>Политика конфиденциальности</a></p>
      </div>
      {#if socials.length}
        <div class="c-footer__tools">
          {#each socials as s, i (i)}<a class="c-footer__tool" href={s.href} target="_blank" rel="noopener">{s.label}</a>{/each}
        </div>
      {/if}
    </div>
  </div>
</footer>

<!-- Phones: the five things people come for, under the thumb. -->
<nav class="c-bar" aria-label="Быстрые действия">
  <a href={L.home} aria-current={cur('home')}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z" /></svg><span>Главная</span></a>
  <a href={L.doctors} aria-current={page === 'doctors' || page === 'doctor' ? 'page' : undefined}><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.6" /><path d="M5 20c.6-3.6 3.4-6 7-6s6.4 2.4 7 6" /></svg><span>Врачи</span></a>
  <a href={L.prices} aria-current={cur('prices')}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 20V4h4.8a4.2 4.2 0 0 1 0 8.4H7M7 16h7.5" /></svg><span>Цены</span></a>
  <a href={d.phoneHref} aria-label={`Позвонить: ${d.phone}`}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.2 4H5a1 1 0 0 0-1 1.1A16 16 0 0 0 18.9 20a1 1 0 0 0 1.1-1v-3.2l-4.2-1.4-1.9 1.9a12 12 0 0 1-6.2-6.2l1.9-1.9z" /></svg><span>Позвонить</span></a>
  <button type="button" data-menu-toggle aria-expanded="false" aria-controls="c-menu"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg><span>Меню</span></button>
</nav>
<dialog class="c-res" id="c-res" aria-labelledby="c-res-t">
  <div class="c-res__head"><h2 id="c-res-t">Онлайн-запись</h2><button type="button" class="c-res__x" data-res-close aria-label="Закрыть запись"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg></button></div>
  <div class="c-res__body" data-res-body></div>
  <p class="c-res__foot">Расписание не открылось? <a href={L.reserve} target="_blank" rel="noopener">Откройте в новой вкладке</a> или позвоните: <a class="c-num" href={d.phoneHref}>{d.phone}</a></p>
</dialog>

<style>
  /* Verbox chat (WordPress footer code): on phones its «Задать вопрос» button and its greeting popup sit on the bottom bar.
     Verbox pins them with `!important` (`#supportTrigger { bottom: 0 }`, `.popup-notification { bottom: 1em }`), so these selectors are more specific. */
  @media (max-width: 760px) {
    :global(body.c-body > .online-chat-root-Verbox #supportTrigger) { bottom: calc(var(--c-bar-h) + env(safe-area-inset-bottom) + 8px) !important; }
    :global(body.c-body > .online-chat-root-Verbox .popup-notification) { bottom: calc(var(--c-bar-h) + env(safe-area-inset-bottom) + 8px) !important; }
    :global(body.c-body:has(#c-menu[data-open='true']) > .online-chat-root-Verbox #supportTrigger) { visibility: hidden; }
  }
</style>
