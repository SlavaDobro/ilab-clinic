// «ЭКО по ОМС», «Томография по ОМС» and «Конференц-зал» from saved pages of the live site → src/data/oms.json, pages.json.
// Usage: node scripts/live-pages.mjs <folder with the saved .html files>
import fs from 'node:fs';
import path from 'node:path';
import { cleanHtml } from './extract/html.mjs';
const dir = process.argv[2];
const read = (f) => { const h = fs.readFileSync(path.join(dir, f + '.html'), 'utf8'); return h.slice(h.indexOf('<div id="content"'), h.indexOf('<footer id="colophon"')); };
const text = (h) => h.replace(/<!--[\s\S]*?-->/g, '').replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;| /g, ' ').replace(/&#8212;|&mdash;/g, '—').replace(/&#8211;|&ndash;/g, '–').replace(/\s+/g, ' ').replace(/\s+([.,])/g, '$1').trim();
const people = (h) => [...h.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)].slice(1).map((r) => {
  const td = [...r[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((m) => m[1]);
  return { name: text(td[0]), slug: td[0].match(/href="[^"]*\/([a-z0-9-]+)\.html"/)?.[1] ?? null, role: text(td[1]), papers: text(td[2]), hours: text(td[3] ?? '').replace(/(\d{1,2})-(\d{2})/g, (_, a, b) => `${+a}:${b}`).replace(/\bc\b/g, 'с').replace(/ С /g, ' с ') };
}).filter((p) => p.name);
const oms = { checked: new Date().toISOString().slice(0, 10), eko: people(read('eko-po-oms')), scan: people(read('kompyuternaya-tomografiya-po-oms')) };
fs.writeFileSync('src/data/oms.json', JSON.stringify(oms, null, 1) + '\n');
const raw = fs.readFileSync('src/data/pages.json', 'utf8');
const pages = JSON.parse(raw).filter((p) => p.id !== 'konferenc-zal');
const h = read('konferenc-zal');
const html = cleanHtml(h.replace(/[\s\S]*?<\/h1>/, '').replace(/<!--[\s\S]*?-->/g, '')).replace(/<p><!--[\s\S]*?--><\/p>/g, '').replace('в кротчайший срок', 'в кратчайший срок').replace('приглашаем к сотрудничеству', 'приглашает к сотрудничеству');
pages.push({ id: 'konferenc-zal', title: 'Конференц-зал', html });
const eol = raw.includes('\r\n') ? '\r\n' : '\n';
const indent = raw.match(/\n(\s+)\{/)?.[1].length ?? 1;
fs.writeFileSync('src/data/pages.json', JSON.stringify(pages, null, raw.includes('\n') && raw.trim().split('\n').length > 1 ? indent : 0).replace(/\n/g, eol) + (raw.endsWith('\n') ? eol : ''));
console.log(oms.eko.length, oms.scan.length, html.length);
