<script>
  // WordPress home page: the same markup as astro/src/pages/index.astro, which also gives the styles (see `from` below and build.mjs);
  // the header and footer are Shell.svelte. Rendered on the server by PHP (translated from this component) and hydrated in the browser.
  // `d` is the content from the plugin (the seed is astro/dist/wp-home.json), `docs` the four doctors' cards,
  // `book` the booking form: clinics, and which specialties have doctors where.
  import { onMount, tick } from 'svelte';
  import Shell from './Shell.svelte';
  import Stories from '../../astro/src/site/Stories.svelte';
  import HeroSlides from '../../astro/src/site/HeroSlides.svelte';
  import BeforeAfter from '../../astro/src/site/BeforeAfter.svelte';
  import DocCard from '../../astro/src/site/DocCard.svelte';

  let { d, media, docs, docsText, book } = $props();
  const L = $derived(d.links);
  const openAddrs = $derived(d.addresses.filter((a) => a.main));
  const tel = (p) => `tel:${p.replace(/[^+\d]/g, '')}`;
  const route = (t) => `https://yandex.ru/maps/?text=${encodeURIComponent('Нижний Новгород, ' + t)}`;

  const deptsWord = (n) => { const m10 = n % 10, m100 = n % 100; return m10 === 1 && m100 !== 11 ? 'отделение' : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? 'отделения' : 'отделений'; };

  // Phones: the long list of departments is shortened only when the script can open it again.
  let short = $state(false);
  let deps, form;
  async function openAll() { short = false; await tick(); deps.querySelectorAll('li a')[8]?.focus({ preventScroll: true }); }

  onMount(() => {
    short = true;
    // Booking form: a clinic without the chosen specialist cannot be picked, and neither can a specialty nobody has there.
    const spec = form.elements.namedItem('spec'), addr = form.elements.namedItem('address');
    const update = () => {
      const by = book.map[new FormData(form).get('who')] ?? book.map.adults;
      for (const o of spec.options) o.disabled = !by[o.value];
      if (spec.selectedOptions[0]?.disabled) spec.value = '';
      const ids = by[spec.value] ?? [], anywhere = book.map.adults[''] ?? [];
      for (const o of addr.options) {
        if (!o.value) continue;
        const known = anywhere.includes(o.value);
        o.disabled = !ids.includes(o.value);
        o.textContent = !o.disabled ? o.dataset.title : known ? `${o.dataset.title} (этого врача нет)` : `${o.dataset.title} (запись по телефону)`;
      }
      if (addr.selectedOptions[0]?.disabled) addr.value = '';
    };
    form.addEventListener('change', update);
    addEventListener('pageshow', update);
    update();
    return () => removeEventListener('pageshow', update);
  });
</script>

<Shell {d} {media} page="home">
  <section class="c-wrap h-top" aria-label="Главное">
    <h1 class="c-sr">{d.intro.title}</h1>
    <Stories stories={d.stories} />
    <div class="h-hero">
      <HeroSlides slides={d.slides} imgBase={`${media}/img`} h1={false} />
      <form class="h-book c-card" bind:this={form} action={L.doctors} method="get" aria-labelledby="h-book-t">
        <h2 id="h-book-t" class="h-book__t">{d.booking.title}</h2>
        <fieldset class="h-seg">
          <legend class="c-sr">Кому нужен врач</legend>
          <label><input type="radio" name="who" value="adults" checked /><span>Взрослому</span></label>
          <label><input type="radio" name="who" value="kids" /><span>Ребёнку</span></label>
        </fieldset>
        <label class="h-f"><span>Специальность</span>
          <select name="spec"><option value="">Любая</option>{#each d.booking.specs as s (s)}<option value={s}>{s}</option>{/each}</select></label>
        <label class="h-f"><span>Клиника</span>
          <select name="address"><option value="">Любая</option>{#each book.addresses as a (a.id)}<option value={a.id} disabled={!a.has} data-title={a.title}>{a.has ? a.title : `${a.title} (запись по телефону)`}</option>{/each}</select></label>
        <button class="c-btn c-btn--primary c-btn--big" type="submit">Показать врачей</button>
        {#if d.booking.reserveText}<a class="c-btn c-btn--soft" href={L.reserve} data-reserve target="_blank" rel="noopener">{d.booking.reserveText}</a>{/if}
        <p class="h-book__tel">Или по телефону <a class="c-num" href={d.phoneHref}>{d.phone}</a></p>
      </form>
    </div>
  </section>

  <section class="c-wrap h-qwrap" aria-label="Быстрые ссылки">
    <ul class="h-quick">
      {#each d.quick as q, i (i)}<li><a href={q.href}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={q.icon} /></svg><span><b>{q.t}</b><small>{q.s}</small></span></a></li>{/each}
    </ul>
  </section>

  <section class="h-sec h-sec--dep" aria-labelledby="h-dep-t">
    <div class="c-wrap">
      <div class="c-sechead"><h2 id="h-dep-t" class="c-h2">Отделения клиники</h2><a href={L.services}>Чем занимается каждое</a></div>
      <ul class="h-deps" id="h-deps" bind:this={deps} data-short={short ? '' : undefined}>
        {#each d.depts as dp, i (i)}<li><a href={dp.href}>{#if dp.icon}<img src={dp.icon} width="72" height="72" alt="" loading="lazy" decoding="async" />{/if}<span>{dp.name}</span></a></li>{/each}
        {#if d.deptsMore}<li class="h-deps__more"><a href={`${L.services}#more`}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg><span>{d.deptsMore}</span></a></li>{/if}
      </ul>
      <button type="button" class="c-btn c-btn--soft h-deps__all" aria-controls="h-deps" onclick={openAll}>Показать все {d.depts.length} {deptsWord(d.depts.length)}</button>
    </div>
  </section>

  {#if docs.length}
    <section class="h-sec" aria-labelledby="h-doc-t">
      <div class="c-wrap">
        <div class="c-sechead"><h2 id="h-doc-t" class="c-h2">Врачи</h2><a href={L.doctors}>{docsText}</a></div>
        <div class="h-docs c-rail">{#each docs as doc (doc.id)}<DocCard d={doc} reviewsUrl={L.reviews} />{/each}</div>
      </div>
    </section>
  {/if}

  {#if d.cases.length}
    <section class="h-sec" aria-labelledby="h-ba-t">
      <div class="c-wrap">
        <div class="c-sechead"><div><h2 id="h-ba-t" class="c-h2">До и после</h2><p>Двигайте границу, чтобы сравнить.</p></div></div>
        <BeforeAfter cases={d.cases} base={media} />
      </div>
    </section>
  {/if}

  <section class="h-sec" aria-labelledby="h-rev-t">
    <div class="c-wrap">
      <div class="c-sechead"><h2 id="h-rev-t" class="c-h2">Отзывы пациентов</h2><a href={L.reviews}>Все отзывы</a></div>
      <div class="h-rev c-rail">
        <div class="h-rate">
          <p class="h-rate__n c-num">{d.reviews.avgText}</p>
          <span class="c-stars" style={`--size:22px;--v:${d.reviews.avg / 5}`} role="img" aria-label={`${d.reviews.avgText} из 5`}></span>
          <p>{d.reviews.countText}</p>
          {#if d.reviews.note}<p class="c-small c-muted">{d.reviews.note}</p>{/if}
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

<style from="../../astro/src/pages/index.astro"></style>
