<script>
  // WordPress page «Специалисты» (/specialisty.html): the same markup as astro/src/pages/specialisty.astro.
  // Rendered on the server by PHP (translated from this component) and hydrated in the browser.
  // `d` is the site content (header, footer, links), `cat` the doctors catalogue edited on the «Специалисты» admin page.
  import Shell from './Shell.svelte';
  import DoctorsAsk from '../../astro/src/site/DoctorsAsk.svelte';

  let { d, media, cat } = $props();
  const L = $derived(d.links);
</script>

<Shell {d} {media} page="doctors">
  <nav class="c-crumbs c-wrap" aria-label="Вы здесь">
    <ol>
      <li><a href={L.home}>Главная</a></li>
      <li><span aria-current="page">Специалисты</span></li>
    </ol>
  </nav>
  <section class="c-wrap" aria-labelledby="cd-title">
    <div class="c-pagehead">
      <h1 id="cd-title" class="c-h1 c-sr">Специалисты клиники</h1>
    </div>
    <DoctorsAsk doctors={cat.list} groups={cat.groups} addresses={cat.addresses} days={cat.days} reviewsUrl={L.reviews} />
  </section>
</Shell>
