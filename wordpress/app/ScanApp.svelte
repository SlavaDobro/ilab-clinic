<script>
  // WordPress page «МРТ, КТ и УЗИ» (/diagnostika.html): the same markup as astro/src/pages/diagnostika.astro and Compare.astro, which also give the styles.
  // Rendered on the server by PHP (translated from this component) and hydrated in the browser.
  // `d` is the content edited on the «МРТ и КТ» admin page (scan, compare, uzi, scanPrices, prep, scanDocs, scanWhere), `docs` the doctors' cards.
  import Shell from './Shell.svelte';
  import BodyScan from '../../astro/src/site/BodyScan.svelte';
  import ScanUzi from '../../astro/src/site/ScanUzi.svelte';
  import DocCard from '../../astro/src/site/DocCard.svelte';

  let { d, media, docs } = $props();
  const L = $derived(d.links);
  const rub = (n) => n.toLocaleString('ru-RU') + ' ₽';
  const tel = (p) => `tel:${p.replace(/[^+\d]/g, '')}`;
  const plural = (n, one, few, many) => { const m10 = n % 10, m100 = n % 100; return m10 === 1 && m100 !== 11 ? one : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? few : many; };
  const lowest = (rows) => Math.min(...rows.map((r) => r.price)); // never called on an empty list
  const mri = $derived(d.scan.zones.flatMap((z) => z.mri));
  const ct = $derived(d.scan.zones.flatMap((z) => z.ct));
  const uzi = $derived(d.uzi.groups.flatMap((g) => g.items));
  const tables = $derived(d.scanPrices.tables.filter((t) => t.rows.length));
  const where = $derived(d.addresses.filter((a) => !a.dental));
  const jumps = $derived([
    { href: '#mri-ct', label: 'МРТ и КТ' },
    uzi.length ? { href: '#uzi', label: 'УЗИ' } : null,
    tables.length ? { href: '#prices', label: 'Все цены' } : null,
    { href: '#prep', label: 'Как подготовиться' },
    docs.length ? { href: '#doctors', label: 'Врачи' } : null,
    { href: '#where', label: 'Где сделать' },
  ].filter(Boolean));
</script>

<Shell {d} {media} page="scan">
  <nav class="c-crumbs c-wrap" aria-label="Вы здесь">
    <ol>
      <li><a href={L.home}>Главная</a></li>
      <li><span aria-current="page">{d.scan.name}</span></li>
    </ol>
  </nav>

  <section class="c-wrap cs-head" aria-labelledby="cs-title">
    <div class="c-pagehead">
      <h1 id="cs-title" class="c-h1 c-sr">{d.scan.name}</h1>
      <p class="c-lead">{#if mri.length && ct.length}МРТ от <b class="c-num">{rub(lowest(mri))}</b>, КТ от <b class="c-num">{rub(lowest(ct))}</b>.{/if} {d.scan.lead}</p>
    </div>
    <nav aria-label="На этой странице">
      <ul class="cs-jumps">{#each jumps as j (j.href)}<li><a class="c-chip" href={j.href}>{j.label}</a></li>{/each}</ul>
    </nav>
  </section>

  <section class="cs-sec" id="mri-ct" aria-labelledby="cs-mri-t">
    <div class="c-wrap">
      <h2 id="cs-mri-t" class="c-h2 cs-scan__t">{d.scan.title}</h2>
      <BodyScan eager zones={d.scan.zones} moreHref="#prep" bookHref={L.contacts} imgBase={`${media}/img`} />
      <div class="cs-cmp">
        <h2 class="c-h2">{d.compare.title}</h2>
        <div class="cmp c-card">
          <table>
            <caption class="c-sr">Сравнение МРТ и КТ</caption>
            <thead><tr><td></td><th scope="col" class="cmp-mri">МРТ</th><th scope="col" class="cmp-ct">КТ</th></tr></thead>
            <tbody>{#each d.compare.rows as [k, a, b], i (i)}<tr><th scope="row">{k}</th><td>{a}</td><td>{b}</td></tr>{/each}</tbody>
          </table>
        </div>
      </div>
    </div>
  </section>

  {#if uzi.length}
    <section class="cs-sec" id="uzi" aria-labelledby="cs-uzi-t">
      <div class="c-wrap cs-split">
        <div class="cs-split__ask">
          <h2 id="cs-uzi-t" class="c-h2">{d.uzi.title}</h2>
          <p class="c-muted">{d.uzi.count ? d.uzi.count : `${uzi.length} ${plural(uzi.length, 'исследование', 'исследования', 'исследований')}`}: {d.uzi.text}. От <b class="c-num">{rub(lowest(uzi))}</b>.</p>
          {#if d.uzi.note}<p class="c-small c-muted">{d.uzi.note}</p>{/if}
          <a class="c-btn c-btn--primary" href={d.phoneHref}>{d.uzi.button}</a>
        </div>
        <div class="cs-split__answer">
          <ScanUzi groups={d.uzi.groups} phone={d.phone} phoneHref={d.phoneHref} />
        </div>
      </div>
    </section>
  {/if}

  {#if tables.length}
    <section class="cs-sec" id="prices" aria-labelledby="cs-prices-t">
      <div class="c-wrap cs-split">
        <div class="cs-split__ask">
          <h2 id="cs-prices-t" class="c-h2">{d.scanPrices.title}</h2>
          <p class="c-muted">{d.scanPrices.text}</p>
          {#if d.scanPrices.note}<p class="c-small c-muted">{d.scanPrices.note}</p>{/if}
        </div>
        <div class="cs-split__answer cs-tables">
          {#each tables as t, i (i)}
            <details class="cs-table" open={i === 0}>
              <summary>
                <span class="cs-table__t">{t.title}</span>
                <span class="cs-table__meta">{t.rows.length} {plural(t.rows.length, 'позиция', 'позиции', 'позиций')}, от <span class="c-num">{rub(lowest(t.rows))}</span>{#if t.sub}. {t.sub}{/if}</span>
                <svg class="cs-table__chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
              </summary>
              <table>
                <caption class="c-sr">{t.title}: исследования и цены</caption>
                <thead><tr><th scope="col">Исследование</th><th scope="col">Цена</th></tr></thead>
                <tbody>{#each t.rows as r, k (k)}<tr><td>{r.name}</td><td class="c-num">{rub(r.price)}</td></tr>{/each}</tbody>
              </table>
            </details>
          {/each}
        </div>
      </div>
    </section>
  {/if}

  <section class="cs-sec" id="prep" aria-labelledby="cs-prep-t">
    <div class="c-wrap">
      <div class="cs-sec__head">
        <h2 id="cs-prep-t" class="c-h2">{d.prep.title}</h2>
        <p class="c-muted">{d.prep.text}</p>
      </div>
      <ul class="cs-prep">
        {#each d.prep.cards as p, i (i)}
          <li class="cs-prep__card">
            <h3 class="cs-prep__t"><span class="cs-prep__tag">{p.title}</span>{#if p.time}<span class="cs-prep__time">{p.time}</span>{/if}</h3>
            <ul class="cs-prep__list">{#each p.items as x, k (k)}<li>{x}</li>{/each}</ul>
          </li>
        {/each}
      </ul>
      <p class="cs-prep__say">{d.prep.say} <a href={d.phoneHref} class="c-num">{d.phone}</a>.</p>
    </div>
  </section>

  {#if docs.length}
    <section class="cs-sec" id="doctors" aria-labelledby="cs-doc-t">
      <div class="c-wrap">
        <div class="cs-sec__head cs-sec__head--row">
          <div>
            <h2 id="cs-doc-t" class="c-h2">{d.scanDocs.title}</h2>
            <p class="c-muted">{d.scanDocs.text}</p>
          </div>
          <a class="c-btn c-btn--line" href={`${L.doctors}?group=diagnostika`}>Все врачи диагностики</a>
        </div>
        <div class="cs-docs c-rail">{#each docs as doc (doc.id)}<DocCard d={doc} reviewsUrl={L.reviews} />{/each}</div>
      </div>
    </section>
  {/if}

  <section class="cs-sec" id="where" aria-labelledby="cs-where-t">
    <div class="c-wrap cs-split">
      <div class="cs-split__ask">
        <h2 id="cs-where-t" class="c-h2">{d.scanWhere.title}</h2>
        <p class="c-muted">{d.scanWhere.text}</p>
        <a class="c-btn c-btn--primary" href={d.phoneHref}>Позвонить: <span class="c-num">{d.phone}</span></a>
      </div>
      <div class="cs-split__answer">
        <ul class="cs-addrs">
          {#each where as a (a.id)}
            <li>
              <h3 class="c-h3">{a.title}</h3>
              {#if a.full}<p class="c-muted c-small">{a.full}</p>{/if}
              {#if a.hours}<p class="c-small">{a.hours}</p>{/if}
              {#if a.phone}<a href={tel(a.phone)} class="c-num cs-tel">{a.phone}</a>{/if}
            </li>
          {/each}
        </ul>
        <a class="c-link cs-more" href={L.contacts}>Все контакты и маршруты</a>
      </div>
    </div>
  </section>
</Shell>

<style from="../../astro/src/pages/diagnostika.astro ../../astro/src/site/Compare.astro"></style>
