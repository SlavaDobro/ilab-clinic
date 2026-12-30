<script>
  // WordPress page of one doctor (/<id>.html): the same markup as astro/src/site/DoctorPage.astro, which also gives the styles (`from`, build.mjs).
  // Rendered on the server by PHP (translated from this component) and hydrated in the browser.
  // `d` is the site content, `doc` the doctor as edited on the «Специалисты» admin page, `similar` four other doctors' cards.
  // Booking (#booking): the clinic's widget where there is one (inc/booking.php); otherwise sample times when `demo` is on, or the phone and the clinic's schedule.
  // Unlike the demo site there is no reviews page with a filter by doctor, so all the reviews open right here.
  import Shell from './Shell.svelte';
  import CBooking from '../../astro/src/site/CBooking.svelte';
  import DocCard from '../../astro/src/site/DocCard.svelte';
  import { short } from '../../astro/src/lib/schedule';
  import { topicCounts } from '../../astro/src/site/topics';

  let { d, media, doc, similar, demo } = $props();
  const L = $derived(d.links);
  const plural = (n, one, few, many) => { const m10 = n % 10, m100 = n % 100; return m10 === 1 && m100 !== 11 ? one : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? few : many; };
  const reviewsWord = (n) => plural(n, 'отзыв', 'отзыва', 'отзывов');
  const mark = (n) => n.toLocaleString('ru-RU', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const rub = (n) => n.toLocaleString('ru-RU') + ' ₽';
  const DEGREE = { kmn: 'Кандидат мед. наук', dmn: 'Доктор мед. наук' };
  const exp = $derived(doc.since ? new Date().getFullYear() - doc.since : 0);

  // The week in the head: a column per day, the bar shows the hours on the clinic's day (every doctor works between 8:00 and 20:00).
  const OPEN = 8 * 60, CLOSE = 20 * 60;
  const pct = (t) => `${((t - OPEN) / (CLOSE - OPEN)) * 100}%`;
  const DAYS = [['Пн', 1], ['Вт', 2], ['Ср', 3], ['Чт', 4], ['Пт', 5], ['Сб', 6], ['Вс', 0]];
  const days = $derived(doc.week ? DAYS.map(([name, i]) => ({ name, hours: doc.week[i] })) : []);

  // Reviews: the first three at once, the rest by the button; a topic shows the reviews that mention it.
  let all = $state(false);
  let topic = $state('');
  const topics = $derived(topicCounts(doc.reviews.map((r) => r.text)).slice(0, 3));
  const about = (r, id) => new RegExp(topics.find((t) => t.id === id).re, 'i').test(r.text);
  const reviews = $derived(topic ? doc.reviews.filter((r) => about(r, topic)) : all ? doc.reviews : doc.reviews.slice(0, 3));

  const sections = $derived([
    doc.bio.length ? { id: 'about', label: 'О враче' } : null,
    doc.education.length ? { id: 'education', label: 'Образование' } : null,
    doc.accreditation.length ? { id: 'accreditation', label: 'Аккредитация' } : null,
    doc.reviews.length ? { id: 'reviews', label: 'Отзывы' } : null,
    similar.length ? { id: 'similar', label: 'Похожие врачи' } : null,
  ].filter(Boolean));
</script>

<Shell {d} {media} page="doctor">
  <nav class="c-crumbs c-wrap" aria-label="Вы здесь">
    <ol>
      <li><a href={L.home}>Главная</a></li>
      <li><a href={L.doctors}>Специалисты</a></li>
      {#if doc.departments.length}<li><a href={doc.departments[0].href}>{doc.departments[0].title}</a></li>{/if}
    </ol>
  </nav>

  <div class="c-wrap cdp">
    <header class="cdp-hero">
      <div class="cdp-photo">
        {#if doc.photo}<img src={doc.photoLg || doc.photo} alt={`${doc.name}, фото`} loading="eager" fetchpriority="high" />{:else}<span class="c-initials">{doc.initials}</span>{/if}
      </div>
      <div class="cdp-intro">
        <h1 class="cdp-name">{doc.name}</h1>
        {#if doc.rating || doc.clinicRating}
          <a class="cdp-rate" href={doc.rating && doc.reviews.length ? '#reviews' : L.reviews}><span class="c-star" aria-hidden="true">★</span> <b>{mark(doc.rating ? doc.rating.avg : doc.clinicRating)}</b><span class="c-sr">{' '}из 5,</span> <span>{doc.rating ? `рейтинг врача, ${doc.rating.count} ${reviewsWord(doc.rating.count)}` : 'рейтинг клиники'}</span></a>
        {/if}
        {#if doc.specs.length}
          <ul class="cdp-specs" aria-label="Специальности">
            {#each doc.specs as s, i (i)}<li class:is-main={i === 0}>{s}</li>{/each}
          </ul>
        {/if}
        <dl class="cdp-keys">
          {#if exp > 0}<div><dt>Стаж</dt><dd>{exp} {plural(exp, 'год', 'года', 'лет')}</dd></div>{/if}
          {#if doc.degree}<div><dt>Степень</dt><dd>{DEGREE[doc.degree]}</dd></div>{/if}
        </dl>
        <div class="cdp-act">
          <a class="c-btn c-btn--primary c-btn--big" href="#booking" data-booking data-doctor={doc.id}>Выбрать время</a>
          <a class="cdp-tel c-num" href={d.phoneHref}>{d.phone}</a>
        </div>
      </div>
      <div class="cdp-side">
        <section aria-labelledby="schedule">
          <h2 id="schedule" class="cdp-side__t">График приёма</h2>
          {#if days.length}
            <ul class="cdp-week">
              {#each days as { name, hours } (name)}
                <li class:is-off={!hours}>
                  <b>{name}</b>
                  <span class="cdp-week__bar" aria-hidden="true">{#if hours}<i style={`top: ${pct(hours[0])}; bottom: calc(100% - ${pct(hours[1])})`}></i>{/if}</span>
                  {#if hours}<span class="cdp-week__h c-num">{short(hours[0])}<span class="c-sr">{' '}до{' '}</span><br />{short(hours[1])}</span>{:else}<span class="cdp-week__h"><span aria-hidden="true">вых.</span><span class="c-sr">выходной</span></span>{/if}
                </li>
              {/each}
            </ul>
          {:else}
            <p class="cdp-side__none">Дни и часы уточнит администратор</p>
          {/if}
        </section>
        {#if doc.addresses.length || doc.departments.length}
          <section aria-labelledby="where">
            <h2 id="where" class="cdp-side__t">Где принимает</h2>
            {#each doc.addresses as a (a.id)}<a class="cdp-addr" href={`${L.contacts}#addr-${a.id}`}>{a.title}</a>{/each}
            {#if doc.departments.length}<ul class="cdp-deps" aria-label="Отделения">{#each doc.departments as x (x.id)}<li><a href={x.href}>{x.title}</a></li>{/each}</ul>{/if}
          </section>
        {/if}
      </div>
    </header>

    <section class="cdp-book" id="booking" aria-labelledby="cdp-book-t">
      <div class="cdp-book__head">
        <h2 id="cdp-book-t" class="c-h2"><span style="white-space: nowrap">Онлайн-запись</span> к врачу</h2>
        <dl class="cdp-book__facts">
          <div><dt>Первичный приём</dt><dd class="c-num">{doc.price == null ? 'Цену уточнит администратор' : doc.price === 0 ? 'Бесплатно' : rub(doc.price)}</dd></div>
        </dl>
      </div>
      {#if doc.widget}
        <div class="cdp-book__widget" data-doctor={doc.id}>{@html doc.widget}</div>
      {:else if demo}
        <p class="cdp-book__demo">{doc.week ? 'Дни и часы приёма взяты из графика врача, свободное время показано для примера.' : 'Дни и время показаны для примера.'} Настоящее расписание: <a href={doc.reserve || L.reserve} data-reserve target="_blank" rel="noopener">{doc.reserve ? 'свободное время врача' : 'все врачи клиники'}</a></p>
        <CBooking id={doc.id} week={doc.week} addresses={doc.addresses} callHref={`${L.contacts}#callback`} />
      {:else}
        <div class="cdp-book__alt">
          <a class="c-btn c-btn--primary c-btn--big" href={doc.reserve || L.reserve} data-reserve target="_blank" rel="noopener">{doc.reserve ? 'Свободное время врача' : 'Расписание всех врачей'}</a>
          <p>Удобнее по телефону? <a class="c-num" href={d.phoneHref}>{d.phone}</a></p>
        </div>
      {/if}
    </section>

    {#if sections.some((s) => s.id !== 'similar')}
      <div class="cdp-body">
        {#if sections.length > 1}
          <nav class="cdp-toc" aria-label="Разделы страницы">
            <ul>{#each sections as s (s.id)}<li><a class="c-chip" href={`#${s.id}`}>{s.label}</a></li>{/each}</ul>
          </nav>
        {/if}

        {#if doc.bio.length}
          <section class="cdp-sec" aria-labelledby="about">
            <h2 id="about" class="c-h2">О враче</h2>
            {#if doc.quote}<blockquote class="cdp-quote"><p>{doc.quote}</p></blockquote>{/if}
            <div class="cdp-prose">{#each doc.bio as p, i (i)}<p>{p}</p>{/each}</div>
          </section>
        {/if}

        {#if doc.education.length}
          <details class="cdp-details" id="education" open>
            <summary>Образование и повышение квалификации</summary>
            <ul class="cdp-list">{#each doc.education as s, i (i)}<li>{s}</li>{/each}</ul>
          </details>
        {/if}
        {#if doc.accreditation.length}
          <details class="cdp-details" id="accreditation" open>
            <summary>Сведения об аккредитации</summary>
            <ul class="cdp-list">{#each doc.accreditation as s, i (i)}<li>{s}</li>{/each}</ul>
          </details>
        {/if}
        {#if doc.reviews.length}
          <section class="cdp-sec" aria-labelledby="reviews">
            <div class="cdp-sec__head">
              <h2 id="reviews" class="c-h2">Отзывы</h2>
              {#if doc.rating}<p class="cdp-score"><b class="c-num">{mark(doc.rating.avg)}</b> из 5, {doc.rating.count} {reviewsWord(doc.rating.count)}</p>{/if}
            </div>
            {#if topics.length}<ul class="cdp-topics" aria-label="Что отмечают пациенты">{#each topics as t (t.id)}<li><button type="button" class="c-chip" aria-pressed={topic === t.id} onclick={() => { topic = topic === t.id ? '' : t.id; }}>{t.title}<span class="cdp-topics__n c-num">{t.count}</span></button></li>{/each}</ul>{/if}
            <ul class="cdp-reviews" id="cdp-reviews">
              {#each reviews as r, i (`${r.date}${r.name}${i}`)}
                <li class="cdp-review">
                  <p class="cdp-review__by"><b>{r.name}</b> <time datetime={r.date}>{r.dateText}</time></p>
                  <p class="cdp-review__stars"><span class="c-stars" style={`--v:${r.rating / 5}`} aria-hidden="true"></span><span class="c-sr">Оценка {r.rating} из 5</span></p>
                  <p>{r.text}</p>
                </li>
              {/each}
            </ul>
            {#if !topic && doc.reviews.length > 3}
              <button type="button" class="c-btn c-btn--line" aria-expanded={all} aria-controls="cdp-reviews" onclick={() => { all = !all; }}>{all ? 'Свернуть отзывы' : `Все ${doc.reviews.length} ${reviewsWord(doc.reviews.length)} о враче`}</button>
            {/if}
          </section>
        {/if}
      </div>
    {/if}
  </div>

  {#if similar.length}
    <section class="c-wrap cdp-similar" aria-labelledby="similar">
      <h2 id="similar" class="c-h2">Похожие врачи</h2>
      <ul class="cdp-similar__grid c-rail">{#each similar as s (s.id)}<li><DocCard d={s} reviewsUrl={L.reviews} /></li>{/each}</ul>
      <a class="c-btn c-btn--line" href={L.doctors}>Все врачи клиники</a>
    </section>
  {/if}
</Shell>

<style from="../../astro/src/site/DoctorPage.astro"></style>
