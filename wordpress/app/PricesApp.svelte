<script>
  // WordPress page «Услуги и цены» (/ceny.html): the same markup as astro/src/pages/ceny.astro.
  // Rendered on the server by PHP (translated from this component) and hydrated in the browser.
  // `d` is the site content (header, footer, links), `prices` the price lists edited on the «Цены» admin page (ilab-home/inc/prices.php).
  import Shell from './Shell.svelte';
  import PricesAsk from '../../astro/src/site/PricesAsk.svelte';

  let { d, media, prices } = $props();
  const L = $derived(d.links);
</script>

<Shell {d} {media} page="prices">
  <nav class="c-crumbs c-wrap" aria-label="Вы здесь">
    <ol>
      <li><a href={L.home}>Главная</a></li>
      <li><span aria-current="page">Услуги и цены</span></li>
    </ol>
  </nav>
  <section class="c-wrap" aria-labelledby="cp-title">
    <div class="c-pagehead"><h1 id="cp-title" class="c-h1 c-sr">Услуги и цены</h1></div>
    <PricesAsk icons={prices.icons} hrefs={prices.hrefs} raw={prices.raw} deptHref="/__ID__.html" labsHref={L.labs} labsId={prices.labsId} phone={d.phone} phoneHref={d.phoneHref} />
  </section>
</Shell>
