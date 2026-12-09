// Extracts public content of the old WordPress site (ilab-clinic.ru) from the
// Duplicator backup into JSON files with the fields the future WordPress theme will use.
//
// Usage: node scripts/extract/extract.mjs [path-to-backup09122026]
// Default backup path: ../../backup09122026 (relative to the astro/ folder).
//
// Only public content is read: posts, pages, terms, post meta and the booking table
// (doctor ↔ Infoclinica code ↔ photo). Service tables (logs, form entries, users,
// reviews with e-mails/IPs) are never read.

import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { parseDump } from './sqlparse.mjs';
import { blocks, cleanHtml, decode, parsePrice, slugify, squash, tableRows, text, titleCaseName } from './html.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const BACKUP = path.resolve(ROOT, process.argv[2] || '../../backup09122026');
const DUMPS = path.join(BACKUP, 'dup-installer');
const OUT = path.join(ROOT, 'src/data');
const PHOTOS_OUT = path.join(ROOT, 'src/assets/doctors');
const REPORT = path.join(ROOT, '..', 'docs', 'content-report.md');

// ---------- load tables ----------
function findDumpDir(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (e.name === 'db_dumps') return p;
      const r = findDumpDir(p);
      if (r) return r;
    }
  }
  return null;
}
const dumpDir = findDumpDir(DUMPS);
if (!dumpDir) throw new Error('db_dumps not found under ' + DUMPS);
const TABLES = ['posts', 'postmeta', 'term_relationships', 'api_onlinebooking_admin'];
const tmp = {};
for (const f of fs.readdirSync(dumpDir)) {
  const m = f.match(/^zdxqj_(.+)-h[0-9a-f]+\.sql\.gz$/);
  if (!m || !TABLES.includes(m[1])) continue;
  const tmpFile = path.join(OUT, `.${m[1]}.sql.tmp`);
  fs.mkdirSync(OUT, { recursive: true });
  // gunzipSync handles multi-member gzip files produced by Duplicator
  fs.writeFileSync(tmpFile, zlib.gunzipSync(fs.readFileSync(path.join(dumpDir, f))));
  tmp[m[1]] = parseDump(tmpFile);
  fs.unlinkSync(tmpFile);
}

// posts columns: 0 ID, 4 content, 5 title, 7 status, 11 slug, 17 parent, 20 type
const posts = tmp.posts;
const P = new Map(posts.map((p) => [p[0], p]));
const cats = {};
for (const [obj, tt] of tmp.term_relationships) (cats[obj] ||= []).push(tt);
const M = {};
for (const [, pid, k, v] of tmp.postmeta) ((M[pid] ||= {})[k] ||= []).push(v);
const meta = (id, k) => (M[id]?.[k] || [])[0];
const published = (p) => p[7] === 'publish';
const slugOf = (p) => decodeURIComponent(p[11]);
function oldUrl(p) {
  const parts = [slugOf(p)];
  let parent = P.get(p[17]);
  while (parent && p[20] === 'page' && parent[0] !== '0') {
    parts.unshift(slugOf(parent));
    parent = P.get(parent[17]);
  }
  return '/' + parts.join('/') + '.html';
}
const warnings = [];
const warn = (s) => warnings.push(s);

// ---------- addresses ----------
const ADDRESSES = [
  { id: 'kazanskoe', title: 'Казанское шоссе, 7 к1', full: '603163, Нижний Новгород, Казанское шоссе, д. 7, корп. 1', phone: '+7 (831) 420-55-55', hours: 'Ежедневно, 8:00–20:00', test: /казанск/i },
  { id: 'novaya', title: 'ул. Новая, 28', full: '603000, Нижний Новгород, ул. Новая, д. 28 (пл. Горького)', phone: '+7 (831) 420-65-55', hours: 'Ежедневно, 8:00–20:00', note: '120 м от метро «Горьковская». Платная парковка на ул. Воровского, 12а, в 5 минутах ходьбы.', test: /нов(ая|ой)/i },
  { id: 'varvarskaya', title: 'ул. Варварская, 13', full: '603006, Нижний Новгород, ул. Варварская, д. 13', phone: '+7 (831) 200-00-33', hours: '', test: /варварск/i },
  { id: 'piskunova', title: 'ул. Пискунова, 21/2', full: 'Нижний Новгород, ул. Пискунова, д. 21/2', phone: '', hours: '', test: /пискунов/i },
];
const addrIds = (s) => ADDRESSES.filter((a) => a.test.test(s || '')).map((a) => a.id);

// ---------- departments & groups ----------
// Draft grouping (to be confirmed by the user): 7 groups.
const GROUPS = [
  { id: 'diagnostika', title: 'Диагностика и анализы' },
  { id: 'stomatologiya', title: 'Стоматология' },
  { id: 'vzroslym', title: 'Взрослым' },
  { id: 'detyam', title: 'Детям' },
  { id: 'hirurgiya', title: 'Хирургия и онкология' },
  { id: 'krasota', title: 'Красота' },
  { id: 'vosstanovlenie', title: 'Восстановление' },
];
// WordPress page ID -> group, plus price posts and "specialists" pages of each department.
const DEPTS = {
  51: { group: 'diagnostika', prices: [2536, 4432] },
  53: { group: 'diagnostika', prices: [] },
  41: { group: 'stomatologiya', prices: [265] },
  9407: { group: 'stomatologiya', prices: [] },
  47: { group: 'vzroslym', prices: [278] },
  43: { group: 'vzroslym', prices: [267] },
  45: { group: 'vzroslym', prices: [269] },
  4894: { group: 'vzroslym', prices: [4962] },
  4713: { group: 'vzroslym', prices: [] },
  4101: { group: 'vzroslym', prices: [] },
  55: { group: 'detyam', prices: [489] },
  4622: { group: 'hirurgiya', prices: [7454] },
  8482: { group: 'hirurgiya', prices: [] },
  9081: { group: 'hirurgiya', prices: [9088] },
  5965: { group: 'hirurgiya', prices: [5990] },
  4069: { group: 'hirurgiya', prices: [] },
  39: { group: 'krasota', prices: [491] },
  49: { group: 'krasota', prices: [263] },
  5704: { group: 'vosstanovlenie', prices: [289] },
  7277: { group: 'vosstanovlenie', prices: [] },
  5324: { group: 'vosstanovlenie', prices: [] },
};
const LAB_PRICE_POST = 495;
const SPECIALIST_PAGES = { 1239: 41, 1252: 43, 1255: 45, 1258: 47, 1261: 55, 1264: 39, 1267: 49, 5588: 4622, 10199: 51 };
const deptSlug = (id) => slugOf(P.get(String(id)));

// Department page content: page-cust pages start with a long menu of all departments; drop it.
function deptIntro(html) {
  let h = html.replace(/<section id="nav_menu[\s\S]*?<\/section>/gi, '').replace(/<ul id="menu-department"[\s\S]*?<\/ul>/gi, '');
  return cleanHtml(h, { rewriteLink });
}

// ---------- link rewriting ----------
function rewriteLink(href) {
  if (!href) return null;
  let h = href.replace(/^https?:\/\/(test\.)?ilab-clinic\.ru/i, '');
  const q = h.match(/^\/?\?(?:p|page_id)=(\d+)/);
  if (q) {
    const t = P.get(q[1]);
    return t ? oldUrl(t) : null;
  }
  if (/^\/wp-content\//.test(h)) return null; // uploads are not in the backup
  return h;
}

// ---------- prices ----------
function priceList(postId) {
  const p = P.get(String(postId));
  if (!p) return null;
  const sections = [];
  let cur = { title: '', items: [] };
  for (const row of tableRows(p[4])) {
    const name = row[0].text;
    const last = row.length > 1 ? row[row.length - 1].text : '';
    if (!name && !last) continue;
    if (/^(услуга|наименование)/i.test(name) && /^(цена|стоимость)/i.test(last)) continue;
    const price = row.length > 1 ? parsePrice(last) : null;
    if (!price || price.value === null) {
      if (name && (!last || row.length === 1)) {
        if (cur.items.length || cur.title) sections.push(cur);
        cur = { title: name.replace(/\s*:$/, ''), items: [] };
      } else if (name) cur.items.push({ name, price: null, priceText: last || null, promo: /акци/i.test(name) });
      continue;
    }
    cur.items.push({ name: name.replace(/\s*\(?АКЦИЯ\)?\s*$/i, '').trim(), price: price.value, from: !!price.from, promo: /акци/i.test(name) });
  }
  if (cur.items.length || cur.title) sections.push(cur);
  return { source: oldUrl(p), title: squash(p[5]), sections: sections.filter((s) => s.items.length) };
}

// ---------- doctors ----------
const rawKey = (s) => titleCaseName(decode(s)).toLowerCase().replace(/ё/g, 'е').replace(/\([^)]*\)/g, ' ').replace(/[^а-яa-z ]/g, ' ').split(/\s+/).filter(Boolean).slice(0, 3).join(' ');
function lev(a, b) {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return dp[a.length][b.length];
}
// Booking table has typos ("Александрована") and maiden names ("Клюева (Палева)"):
// match to an existing doctor when surname matches (or the name in brackets does)
// and first name / patronymic differ by a few letters.
const knownKeys = [];
function nameKey(s) {
  const k = rawKey(s);
  const alt = (decode(s).match(/\(([^)]+)\)/) || [])[1];
  const [sur, first, pat = ''] = k.split(' ');
  const surnames = [sur, alt && alt.toLowerCase().replace(/ё/g, 'е').trim()].filter(Boolean);
  for (const known of knownKeys) {
    if (known === k) return known;
    const [ks, kf, kp = ''] = known.split(' ');
    if (surnames.includes(ks) && lev(first, kf) <= 1 && lev(pat, kp) <= 3) return known;
  }
  // a known doctor whose bracketed maiden name equals this surname
  for (const [key, d] of doctors) if (d.altSurname && d.altSurname === sur && key.split(' ')[1] === first) return key;
  knownKeys.push(k);
  return k;
}
const isPersonTitle = (s) => /^[А-ЯЁ][А-ЯЁа-яё-]+( \([^)]+\))? [А-ЯЁ][А-ЯЁа-яё]+ [А-ЯЁ][А-ЯЁа-яё]+(\s+(оглы|кызы|ОГЛЫ|КЫЗЫ))?\s*$/.test(s.trim());

const doctors = new Map(); // key -> doctor
function doc(key) {
  if (!doctors.has(key)) doctors.set(key, { key, name: '', role: '', departments: new Set(), addresses: new Set(), schedule: [], accreditation: [], education: [], bio: [], quote: '', infoclinicaIds: new Set(), infoclinicaDepts: new Set(), photoHash: null, oldUrl: null, wpPhoto: null, sources: new Set() });
  return doctors.get(key);
}

// 1) doctor posts
const SECTION_MARKERS = [
  ['schedule', /^график работы/i],
  ['accreditation', /^(сведения об аккредитации|аккредитац|сертификат специалиста|сертификаты)/i],
  ['education', /^(образование|повышение квалификации|курсы повышения|профессиональная переподготовка)/i],
];
for (const p of posts) {
  if (p[20] !== 'post' || !published(p) || !isPersonTitle(decode(p[5]))) continue;
  const d = doc(nameKey(p[5]));
  d.name = titleCaseName(squash(p[5]));
  d.altSurname = ((decode(p[5]).match(/\(([^)]+)\)/) || [])[1] || '').toLowerCase().replace(/ё/g, 'е').trim() || null;
  d.oldUrl = oldUrl(p);
  d.sources.add('wp');
  const img = p[4].match(/<img[^>]+src="([^"]+)"/i);
  if (img) d.wpPhoto = img[1].replace(/^https?:\/\/(test\.)?ilab-clinic\.ru/i, '');
  const h3 = p[4].match(/<h3[^>]*>([\s\S]*?)<\/h3>/i);
  if (h3 && text(h3[1]).length < 200) d.role ||= text(h3[1]);
  let section = 'bio';
  for (const line of blocks(p[4].replace(/<h3[^>]*>[\s\S]*?<\/h3>/i, ''))) {
    const hit = SECTION_MARKERS.find(([, re]) => re.test(line));
    if (hit) {
      section = hit[0];
      const rest = line.replace(/^[^:]*:\s*/, '');
      if (rest && rest !== line && rest.length > 2) d[section].push(rest);
      continue;
    }
    if (section === 'bio' && /^[«"“][^«»"“”]+[»"”][.!]?$/.test(line) && !d.quote) { d.quote = line.replace(/^[«"“]|[»"”][.!]?$/g, ''); continue; }
    d[section].push(line);
  }
}

// 2) booking table: Infoclinica code, photo, address, specialty
// columns: id, dcode, photo hash, name, infoclinica dept, address, title
for (const r of tmp.api_onlinebooking_admin) {
  const d = doc(nameKey(r[3]));
  d.name ||= titleCaseName(squash(r[3]));
  d.infoclinicaIds.add(r[1]);
  d.infoclinicaDepts.add(r[4]);
  d.photoHash ||= r[2];
  addrIds(r[5]).forEach((a) => d.addresses.add(a));
  if (!d.role && r[6]) d.role = squash(r[6]);
  d.sources.add('infoclinica');
}

// 3) specialists pages: department membership, role, address
for (const [pageId, deptId] of Object.entries(SPECIALIST_PAGES)) {
  const p = P.get(pageId);
  if (!p) continue;
  for (const card of p[4].matchAll(/<h3[^>]*>([\s\S]*?)<\/h3>\s*<p>([\s\S]*?)<\/p>/gi)) {
    const name = text(card[1]);
    if (!name || name.split(' ').length < 2) continue;
    const d = doc(nameKey(name));
    d.name ||= titleCaseName(name);
    d.departments.add(deptSlug(deptId));
    const role = card[2].match(/<em>([\s\S]*?)<\/em>/i);
    if (role && !d.role) d.role = text(role[1]);
    const addr = card[2].match(/<strong>([\s\S]*?)<\/strong>/i);
    if (addr) addrIds(text(addr[1])).forEach((a) => d.addresses.add(a));
    d.sources.add('specialists-page');
  }
}

// Department guess from role keywords for doctors that are not on any specialists page.
const ROLE_DEPT = [
  [/стоматолог|ортодонт|челюстно/i, 41],
  [/гинеколог|репродукт|акушер|маммолог/i, 43],
  [/уролог|андролог/i, 45],
  [/кардиолог|аритмолог/i, 4894],
  [/оторинолар|отоларинг|лор/i, 4713],
  [/нейрохирург/i, 8482],
  [/флеболог|ангиохирург|сосудист/i, 9081],
  [/травматолог|ортопед/i, 5965],
  [/онколог|химиотерап/i, 4069],
  [/пластическ/i, 39],
  [/косметолог|дерматовенеролог|трихолог/i, 49],
  [/физиотерапевт|массаж|реабилитолог|лфк/i, 5704],
  [/педиатр|детск/i, 55],
  [/рентген|узи|ультразвук|функциональной диагностики|мрт|кт/i, 51],
  [/хирург|проктолог|колопроктолог|эндоскоп/i, 4622],
  [/терапевт|гастроэнтеролог|невролог|эндокринолог|инфекционист|аллерголог|пульмонолог|ревматолог|психотерапевт|офтальмолог/i, 47],
];

const usedSlugs = new Set();
const doctorList = [];
fs.rmSync(PHOTOS_OUT, { recursive: true, force: true });
fs.mkdirSync(PHOTOS_OUT, { recursive: true });
for (const d of doctors.values()) {
  if (!d.name) continue;
  let slug = d.oldUrl ? d.oldUrl.replace(/^\/|\.html$/g, '') : slugify(d.name);
  while (usedSlugs.has(slug)) slug += '-2';
  usedSlugs.add(slug);
  if (!d.departments.size) {
    const hit = ROLE_DEPT.find(([re]) => re.test(d.role));
    if (hit) d.departments.add(deptSlug(hit[1]));
    else warn(`Врач без отделения: ${d.name} (${d.role || 'специальность не указана'})`);
  }
  let photo = null;
  if (d.photoHash) {
    const src = path.join(BACKUP, 'api_onlinebooking', d.photoHash + '.jpg');
    // Some booking photos are blank white placeholders: skip them, the card shows initials instead.
    const blank = fs.existsSync(src) && (await sharp(src).stats()).channels.slice(0, 3).every((c) => c.stdev < 3);
    if (blank) warn(`Пустое фото в записи на приём: ${d.name}`);
    if (fs.existsSync(src) && !blank) {
      fs.copyFileSync(src, path.join(PHOTOS_OUT, slug + '.jpg'));
      photo = slug + '.jpg';
    }
  }
  const degree = (d.role.match(/к\.?\s?м\.?\s?н\.?|д\.?\s?м\.?\s?н\.?|кандидат медицинских наук|доктор медицинских наук/i) || [])[0] || '';
  doctorList.push({
    id: slug,
    name: d.name,
    role: d.role.replace(/\s+/g, ' ').trim(),
    degree: degree ? (/^д/i.test(degree) ? 'Доктор медицинских наук' : 'Кандидат медицинских наук') : '',
    departments: [...d.departments],
    addresses: [...d.addresses],
    photo,
    quote: d.quote,
    bio: d.bio.filter((l) => l.length > 2),
    schedule: d.schedule,
    accreditation: d.accreditation,
    education: d.education,
    infoclinicaIds: [...d.infoclinicaIds],
    oldUrl: d.oldUrl,
    hasPage: !!d.oldUrl,
  });
}
doctorList.sort((a, b) => a.name.localeCompare(b.name, 'ru'));

// ---------- services ----------
const services = [];
const svcPosts = posts.filter((p) => p[20] === 'post' && published(p) && (cats[p[0]] || []).includes('8') && !isPersonTitle(decode(p[5])));
const deptOfPost = (id, seen = new Set()) => {
  if (seen.has(id)) return null;
  seen.add(id);
  const srpg = meta(id, 'srpg');
  if (srpg && DEPTS[srpg]) return srpg;
  const parent = meta(id, 'srtw');
  return parent ? deptOfPost(parent, seen) : null;
};
for (const p of svcPosts) {
  const dept = deptOfPost(p[0]);
  const parent = meta(p[0], 'srtw');
  const html = cleanHtml(p[4], { rewriteLink });
  const intro = blocks(p[4].replace(/<div class="subcategory">[\s\S]*?<\/div>/gi, '')).find((l) => l.length > 60) || '';
  if (!dept) warn(`Услуга без отделения: ${squash(p[5])} (${oldUrl(p)})`);
  services.push({
    id: slugOf(p),
    title: squash(p[5]),
    department: dept ? deptSlug(dept) : null,
    parent: parent && P.get(parent) ? slugOf(P.get(parent)) : null,
    intro: intro.length > 320 ? intro.slice(0, 317).replace(/\s+\S*$/, '') + '…' : intro,
    html,
    oldUrl: oldUrl(p),
  });
}
services.sort((a, b) => a.title.localeCompare(b.title, 'ru'));

// ---------- departments ----------
const departments = Object.entries(DEPTS).map(([id, def]) => {
  const p = P.get(id);
  const prices = def.prices.map(priceList).filter(Boolean);
  return {
    id: slugOf(p),
    title: squash(p[5]),
    group: def.group,
    html: deptIntro(p[4]),
    prices,
    services: services.filter((s) => s.department === slugOf(p)).map((s) => s.id),
    doctors: doctorList.filter((d) => d.departments.includes(slugOf(p))).map((d) => d.id),
    oldUrl: oldUrl(p),
  };
});

// ---------- analyses (laboratory price list) ----------
const lab = priceList(LAB_PRICE_POST);
const analyses = [];
for (const s of lab?.sections || []) for (const it of s.items) analyses.push({ id: slugify(it.name).slice(0, 80), name: it.name, section: s.title, price: it.price, code: '', term: '', preparation: '', biomaterial: '' });

// ---------- promos ----------
const promoPage = P.get('32');
const promos = [];
{
  let section = '';
  for (const row of tableRows(promoPage[4])) {
    const name = row[0].text;
    const priceText = row[1]?.text || '';
    if (!name) continue;
    if (row[0].strong && !priceText) { section = name; continue; }
    const price = parsePrice(priceText);
    promos.push({ id: slugify(name).slice(0, 80), title: name.replace(/\s*\(?АКЦИЯ\)?\s*$/i, '').trim(), section, price: price?.value ?? null, priceText: priceText || null, oldPrice: null, validUntil: null, conditions: '' });
  }
}
const promoNotes = cleanHtml(promoPage[4].replace(/[\s\S]*<\/table>/i, ''), { rewriteLink });

// ---------- informational pages ----------
const PAGE_IDS = { patsientam: 5514, licenzii: 20, kontakty: 22, policy: 2267, 'online-consult': 8755, oplata: 3805, vakansii: 9039, partnery: 7304 };
const pages = Object.entries(PAGE_IDS).map(([id, pid]) => {
  const p = P.get(String(pid));
  return p ? { id, title: squash(p[5]), html: cleanHtml(p[4], { rewriteLink }), oldUrl: oldUrl(p) } : null;
}).filter(Boolean);

// ---------- old URLs (for redirects / identical URLs) ----------
const oldUrls = [];
for (const p of posts) if (published(p) && (p[20] === 'post' || p[20] === 'page')) oldUrls.push({ url: oldUrl(p), title: squash(p[5]), type: p[20] });

// ---------- write ----------
const write = (name, data) => fs.writeFileSync(path.join(OUT, name), JSON.stringify(data, null, 1) + '\n');
write('addresses.json', ADDRESSES.map(({ test, ...a }) => a));
write('groups.json', GROUPS);
write('departments.json', departments);
write('doctors.json', doctorList);
write('services.json', services);
write('analyses.json', { source: lab?.source || null, items: analyses });
write('promos.json', { items: promos, notesHtml: promoNotes });
write('pages.json', pages);
write('old-urls.json', oldUrls.sort((a, b) => a.url.localeCompare(b.url)));

// ---------- report ----------
const withPhoto = doctorList.filter((d) => d.photo).length;
const withPage = doctorList.filter((d) => d.hasPage).length;
const priceItems = departments.reduce((n, d) => n + d.prices.reduce((m, pl) => m + pl.sections.reduce((k, s) => k + s.items.length, 0), 0), 0);
const report = `# Извлечение контента из бэкапа старого сайта

Сгенерировано скриптом \`astro/scripts/extract/extract.mjs\`. Источник: дамп базы WordPress из \`backup09122026\`.

## Итог

| Что | Сколько |
|---|---|
| Врачи | ${doctorList.length} |
| — с фото (из папки записи Инфоклиники) | ${withPhoto} |
| — со своей страницей на старом сайте | ${withPage} |
| — с кодом врача в Инфоклинике | ${doctorList.filter((d) => d.infoclinicaIds.length).length} |
| Отделения | ${departments.length} в ${GROUPS.length} группах |
| Услуги | ${services.length} |
| Позиции в прайсах отделений | ${priceItems} |
| Анализы (прайс лаборатории) | ${analyses.length} |
| Позиции в акциях | ${promos.length} |
| Информационные страницы | ${pages.length} |
| Старые адреса страниц | ${oldUrls.length} |

## Что требует внимания

- **Фото из медиатеки WordPress (\`wp-content/uploads\`) в бэкапе нет.** Фото врачей взяты из папки записи (\`api_onlinebooking\`), их ${withPhoto} из ${doctorList.length}. Остальным нужна медиатека или фото от клиники. Картинки внутри статей услуг убраны.
- Прайсы неврологии, эндокринологии, массажа и старые версии кардиологии и диагностики со страницы «Цены» не открываются. Их не переносил.
- Тексты переносятся как есть. Устаревшие сведения (даты аккредитаций, графики) проверяет клиника.
- Отзывы (\`wpcr3_review\`) не переносил: в этой таблице есть e-mail и IP авторов.

## Предупреждения скрипта (${warnings.length})

${warnings.map((w) => '- ' + w).join('\n') || '- нет'}
`;
fs.writeFileSync(REPORT, report);
console.log(report.split('## Предупреждения')[0]);
console.log('warnings:', warnings.length);
