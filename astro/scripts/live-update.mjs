// Prices that changed on the live site after the backup of 09.12.2026.
// Usage: node scripts/live-update.mjs <folder with saved pages> (price-stomatologicheskoe-otdelenie.html, specialnye.html)
//  → src/data/price-updates.json (a new price list replaces the department's old one, see src/lib/data.ts)
//  → src/data/offers.json (the «Акции» page)
import fs from 'node:fs';
import path from 'node:path';
import { tableRows, parsePrice } from './extract/html.mjs';

const dir = process.argv[2], day = process.argv[3] ?? '2026-12-22';
const page = (f) => { const h = fs.readFileSync(path.join(dir, f), 'utf8'); return h.slice(h.indexOf('<div id="content"'), h.indexOf('<footer id="colophon"')); };
const rows = (f) => (page(f).match(/<table[\s\S]*?<\/table>/g) ?? []).flatMap(tableRows);
const price = (t) => (/бесплат/i.test(t) ? 0 : parsePrice(t)?.value ?? null);
const cleanName = (n) => n.replace(/\s*\(?АКЦИЯ\)?\s*$/i, '').replace(/\(\s+/g, '(').trim();

const dental = rows('price-stomatologicheskoe-otdelenie.html').filter((r) => r.length > 1 && !/^услуга$/i.test(r[0].text) && price(r[1].text) != null)
  .map((r) => ({ name: r[0].text, price: price(r[1].text), from: false, promo: false }));
// Braces and bite correction are one of the clinic's directions of its own («ИмиджБрекетЛаб»), so its page gets its lines.
const ortho = (i) => /брекет|ортодонт|прикус|элайнер/i.test(i.name);
const list = (items, title) => [{ source: '/stomatologicheskoe-otdelenie.html', title, sections: [{ title: '', items }] }];
fs.writeFileSync('src/data/price-updates.json', JSON.stringify({
  checked: day,
  departments: { stomatologiya: list(dental.filter((i) => !ortho(i)), 'Стоматология'), 'ortodonticheskaya-klinika': list(dental.filter(ortho), 'Ортодонтия') },
}, null, 1) + '\n');

const DEPT = [[/ПОЛИКЛИНИ/, 'poliklinicheskoe-otdelenie'], [/КАРДИО/, 'tsentr-kardiologii'], [/ДИАГНОСТИ/, 'diagnosticheskoe-otdelenie'], [/ЖЕНСК/, 'woman'], [/КОСМЕТ/, 'kosmetologiya'], [/СТОМАТ/, 'stomatologiya']];
const offers = {}; let cur = null;
for (const r of rows('specialnye.html')) {
  const name = r[0].text;
  if (!name) continue;
  const p = r[1]?.text ? price(r[1].text) : null;
  if (p == null) { const d = DEPT.find(([re]) => re.test(name)); if (!d) throw new Error('Неизвестный раздел: ' + name); cur = d[1]; offers[cur] ??= []; continue; }
  const it = { name: cleanName(name), price: p, promo: /акци/i.test(name) };
  if (!offers[cur].some((x) => x.name === it.name && x.price === it.price)) offers[cur].push(it);
}
fs.writeFileSync('src/data/offers.json', JSON.stringify({ source: `Страница «Акции» живого сайта (/specialnye-predlogeniya.html), сверено ${day}`, departments: offers }, null, 1) + '\n');
console.log('стоматология', dental.length, 'из них ортодонтия', dental.filter(ortho).length, '; акции', Object.entries(offers).map(([k, v]) => `${k} ${v.length}`).join(', '));
