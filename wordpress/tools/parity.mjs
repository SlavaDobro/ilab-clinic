// Compares the HTML the plugin prints with Svelte's own server renderer on the same content,
// so the browser part can take over the page without rebuilding it.
// Usage (after build.mjs, with the stand running): node wordpress/tools/parity.mjs http://localhost:8094/
//   or /specialisty.html, /diagnostika.html, /ceny.html, /<doctor>.html there (the stand shows the new pages to everybody, see stand.sh).
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const url = process.argv[2] ?? 'http://localhost:8094/';
const html = await (await fetch(url)).text();
const json = html.match(/<script type="application\/json" id="ilab-home-data">([\s\S]*?)<\/script>/)?.[1];
const open = '<div id="ilab-home">';
const start = html.indexOf(open);
if (!json || start < 0) { console.log('no new page at', url); process.exit(1); }
const page = html.match(/<body[^>]*data-page="([a-z]+)"/)?.[1];
const php = html.slice(start + open.length, html.indexOf('</div>\n<script type="application/json" id="ilab-home-data">'));
const { render } = await import(pathToFileURL(path.join(here, '../node_modules/svelte/src/server/index.js')).href);
const modules = await import(pathToFileURL(path.join(here, '../dist/node/server.js')).href);
const { body } = render(modules[{ home: 'HomeApp', doctors: 'DoctorsApp', doctor: 'DoctorApp', scan: 'ScanApp', prices: 'PricesApp' }[page]], { props: JSON.parse(json) });
if (php === body) { console.log(`same: ${body.length} characters`); process.exit(0); }
let i = 0;
while (php[i] === body[i]) i++;
console.log(`DIFFERENT at ${i} (php ${php.length}, svelte ${body.length})\n  php:    ${JSON.stringify(php.slice(Math.max(0, i - 150), i + 150))}\n  svelte: ${JSON.stringify(body.slice(Math.max(0, i - 150), i + 150))}`);
process.exit(1);
