// Browser part of every page: takes over the markup the plugin printed (ilab-home/inc/render.php),
// or builds the page itself if the server could not print it.
import { hydrate, mount } from 'svelte';
import '../../astro/src/site/c.css';
import '../../astro/src/site/vision.css';

export function start(Page) {
  const target = document.getElementById('ilab-home');
  const data = document.getElementById('ilab-home-data');
  if (target && data) (target.firstChild ? hydrate : mount)(Page, { target, props: JSON.parse(data.textContent) });
}
