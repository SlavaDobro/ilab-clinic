// Browser part of the WordPress page «Специалисты»: takes over the markup the plugin printed (ilab-home/inc/render.php),
// or builds the page itself if the server could not print it.
import { hydrate, mount } from 'svelte';
import DoctorsApp from './DoctorsApp.svelte';
import '../../astro/src/site/c.css';

const target = document.getElementById('ilab-home');
const data = document.getElementById('ilab-home-data');
if (target && data) (target.firstChild ? hydrate : mount)(DoctorsApp, { target, props: JSON.parse(data.textContent) });
