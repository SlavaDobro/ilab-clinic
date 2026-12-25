// Data shaping for «Услуги и отделения» (otdeleniya.astro) and the department pages (DeptPage.astro).
// Reads src/lib/* only. Everything shown is taken from the clinic's data; nothing is invented.
import { departments, services, deptName, deptFromPrice, isVisitItem, type Department, type PriceItem } from '../lib/data';
import { SERVICES } from './specialties';
import { pageHref, base } from './data';
import offersData from '../data/offers.json';

export const plural = (n: number, one: string, few: string, many: string) => {
  const m10 = n % 10, m100 = n % 100;
  return m10 === 1 && m100 !== 11 ? one : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? few : many;
};
export const servicesWord = (n: number) => plural(n, 'услуга', 'услуги', 'услуг');
export const deptsWord = (n: number) => plural(n, 'отделение', 'отделения', 'отделений');

export const deptServices = (id: string) => services.filter((s) => s.department === id);

/** Top-level services of a department with their sub-services (children via `parent`). */
export function serviceTree(id: string) {
  const list = deptServices(id);
  const ids = new Set(list.map((s) => s.id));
  return list
    .filter((s) => !s.parent || !ids.has(s.parent))
    .map((s) => ({ id: s.id, title: s.title, children: list.filter((c) => c.parent === s.id).map((c) => c.title) }));
}

/** Old price-list headings are often in capitals ("УВЕЛИЧЕНИЕ ГРУДИ"); show them in sentence case, keep brand words. */
const ACRONYMS = new Set(['УЗИ', 'МРТ', 'КТ', 'МСКТ', 'ЭКГ', 'ЛОР', 'ЧЛХ', 'ФГДС']);
export function niceTitle(t: string) {
  const s = t
    .replace(/КОМПЬТЕРН/g, 'КОМПЬЮТЕРН')
    .replace(/\(\s+/g, '(')
    .replace(/[А-ЯЁа-яё]+/g, (w) => (w.length > 1 && w === w.toUpperCase() && !ACRONYMS.has(w) ? w.toLowerCase() : w))
    .trim();
  return s ? s[0].toUpperCase() + s.slice(1) : s;
}

export interface PriceSection { id: string; title: string; items: PriceItem[] }

/** Price sections of a department: sections with the same heading are merged, duplicate rows dropped. */
export function priceSections(d: Department): PriceSection[] {
  const out: PriceSection[] = [];
  for (const pl of d.prices) {
    for (const s of pl.sections) {
      let title = niceTitle(s.title);
      if (!title) {
        const consult = s.items.filter((i) => /при[её]м|консультац/i.test(i.name)).length;
        title = consult >= s.items.length / 2 ? 'Приём и консультации' : niceTitle(pl.title) || 'Основное';
      }
      let sec = out.find((x) => x.title.toLowerCase() === title.toLowerCase());
      if (!sec) { sec = { id: `p${out.length + 1}`, title, items: [] }; out.push(sec); }
      for (const it of s.items) {
        if (it.price == null && !it.priceText) continue;
        if (!sec.items.some((x) => x.name === it.name && x.price === it.price)) sec.items.push(it);
      }
    }
  }
  return out.filter((s) => s.items.length);
}

/** First-visit prices in the department's price list: the lowest paid one and whether some first visits are free. */
export function firstVisit(d: Department): { min: number | null; free: boolean } {
  const items = d.prices.flatMap((pl) => pl.sections.flatMap((s) => s.items)).filter((i) => i.price != null && isVisitItem(i.name, d.id));
  const paid = items.filter((i) => i.price! > 0).map((i) => i.price!);
  return { min: paid.length ? Math.min(...paid) : null, free: items.some((i) => i.price === 0) };
}

/** Short extract of the old marketing text: the first paragraph(s) before the first sub-heading, sanitised. */
export function aboutExtract(html: string, limit = 700): string {
  const clean = html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/&shy;|­/g, '')
    .replace(/<(\/?)(p|ul|ol|li|b|strong|em|i|h[1-6])\b[^>]*>/gi, '<$1$2>')
    .replace(/<(?!\/?(p|ul|ol|li|b|strong|em|i|h[1-6])>)[^>]+>/gi, '');
  const blocks = clean.match(/<(p|ul|ol|h[1-6])>[\s\S]*?<\/\1>/gi) ?? [];
  const out: string[] = [];
  let len = 0;
  for (const b of blocks) {
    if (/^<h/i.test(b)) { if (out.length) break; continue; }
    const text = b.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
    if (!text) continue;
    if (len && len + text.length > limit) break;
    out.push(b.replace(/\s+/g, ' ').replace(/<p>\s+/g, '<p>'));
    len += text.length;
  }
  return out.join('');
}

/** The whole old text as clean blocks (p, ul, ol; headings become h3) for «Об отделении». */
export function aboutBlocks(html: string): string[] {
  const clean = html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/&shy;|­/g, '')
    .replace(/<(\/?)(p|ul|ol|li|b|strong|em|i|h[1-6])\b[^>]*>/gi, '<$1$2>')
    .replace(/<(?!\/?(p|ul|ol|li|b|strong|em|i|h[1-6])>)[^>]+>/gi, '');
  const blocks = clean.match(/<(p|ul|ol|h[1-6])>[\s\S]*?<\/\1>/gi) ?? [];
  return blocks
    .map((b) => b.replace(/\s+/g, ' ').replace(/<p>\s+/g, '<p>').replace(/<(\/?)h[1-6]>/gi, '<$1h3>'))
    .filter((b) => b.replace(/<[^>]+>/g, '').trim())
    .filter((b) => !/Телекабинет врача/.test(b)); // a video-widget label on the old site, not text
}

/** One piece of the «Об отделении» text: a paragraph, or a list with the sentence that introduced it («…следующие:»). */
export type AboutPart = { kind: 'p'; html: string } | { kind: 'list'; ordered: boolean; intro: string | null; items: string[]; long: boolean };
export interface AboutSection { id: string | null; title: string | null; parts: AboutPart[] }
/** The old department text laid out for reading: an opening paragraph, then sections by the old subheadings.
 *  Words stay as on the old site; only leftovers of its layout are dropped (dead «Цены на услуги» links, code scraps)
 *  and list items lose their trailing «;» and start with a capital letter, because they are shown as separate tiles. */
export function aboutDoc(html: string): { lead: string | null; sections: AboutSection[]; minutes: number } {
  const text = (b: string) => b.replace(/<[^>]+>/g, '').replace(/&[a-z]+;|&#\d+;/g, ' ').trim();
  const blocks = aboutBlocks(html).filter((b) => {
    const t = text(b);
    return t.length > 1 && !/^Цены на услуги( отделения)?\.?$/i.test(t) && !/Телекабинет/.test(t) && !/&lt;!|<!/.test(b);
  });
  const item = (li: string) => {
    const h = li.trim().replace(/[;,.]+\s*$/, '');
    return h.replace(/^((?:<[^>]+>)*)\s*([а-яёa-z])/, (_, tags, c) => tags + c.toUpperCase());
  };
  const sections: AboutSection[] = [{ id: null, title: null, parts: [] }];
  let n = 0;
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i], cur = sections[sections.length - 1];
    if (/^<h3>/.test(b)) { sections.push({ id: `about-${++n}`, title: text(b).replace(/[:.]\s*$/, ''), parts: [] }); continue; }
    const list = b.match(/^<(ul|ol)>([\s\S]*)<\/\1>$/);
    if (list) {
      const items = (list[2].match(/<li>[\s\S]*?<\/li>/g) ?? []).map((x) => item(x.replace(/<\/?li>/g, ''))).filter((x) => text(x));
      const prev = cur.parts[cur.parts.length - 1];
      const intro = prev?.kind === 'p' && /:\s*$/.test(text(prev.html)) ? (cur.parts.pop() as { html: string }).html : null;
      const avg = items.reduce((s, x) => s + text(x).length, 0) / Math.max(1, items.length);
      cur.parts.push({ kind: 'list', ordered: list[1] === 'ol', intro, items, long: avg > 90 });
      continue;
    }
    cur.parts.push({ kind: 'p', html: b.replace(/^<p>|<\/p>$/g, '') });
  }
  const first = sections[0];
  const lead = first.parts[0]?.kind === 'p' ? (first.parts.shift() as { html: string }).html : null;
  const chars = blocks.reduce((s, b) => s + text(b).length, 0);
  return { lead, sections: sections.filter((x) => x.parts.length), minutes: Math.max(1, Math.round(chars / 1200)) };
}

/** Special offers of a department: the «Акции» page of the old site (src/data/offers.json). */
export const deptOffers = (id: string): { name: string; price: number | null; promo: boolean }[] =>
  (offersData.departments as Record<string, { name: string; price: number | null; promo: boolean }[]>)[id] ?? [];

/** Department icon (generated through ChatGPT): public/dept/<id>.webp.
 *  Pages check that the file exists (node:fs lives in .astro files, not here). */
export const DEPT_ICON_FILE = (id: string) => `public/dept/${id}.webp`;
export const deptIconHref = (id: string) => `${base}/dept/${id}.webp`;
/** Header photo of a department page (generated through ChatGPT, `scripts/dept-photos.mjs`): wide and phone crops. */
export const DEPT_PHOTO_FILE = (id: string) => `public/dept/photo/${id}.webp`;
export const deptPhotoHref = (id: string, phone = false) => `${base}/dept/photo/${id}${phone ? '-m' : ''}.webp`;

/** Before/after ILLUSTRATIONS (generated through ChatGPT, not photos of the clinic's patients), shown where the result
 *  is visible to the eye. Files: public/ba/<file>.webp. */
export const BEFORE_AFTER: Record<string, { file: string; title: string }[]> = {
  'plasticheskaya-xirurgiya': [
    { file: 'rinoplastika', title: 'Ринопластика' },
    { file: 'blefaroplastika', title: 'Блефаропластика' },
    { file: 'otoplastika', title: 'Отопластика' },
  ],
  kosmetologiya: [
    { file: 'fotoomolozhenie', title: 'Фотоомоложение' },
    { file: 'chistka-lica', title: 'Чистка лица' },
  ],
  stomatologiya: [
    { file: 'brekety', title: 'Исправление прикуса брекетами' },
    { file: 'otbelivanie', title: 'Отбеливание зубов' },
  ],
  'travmatologiya-i-ortopediya': [
    { file: 'halljuks', title: 'Лечение вальгусной деформации стопы' },
  ],
};

/** Where "Записаться" leads: the doctors catalogue with a phrase it understands (see DoctorsAsk). */
const BOOK_QUERY: Record<string, string> = {
  stomatologiya: 'Стоматолог',
  'ortodonticheskaya-klinika': 'Ортодонт',
  woman: 'Гинеколог',
  urologiya: 'Уролог',
  'tsentr-kardiologii': 'Кардиолог',
  'lor-otdelenie': 'ЛОР',
  xirurgiya: 'Хирург',
  'tsentr-nejrohirurgii': 'Нейрохирург',
  'flebologicheskoe-otdelenie': 'Флеболог',
  'travmatologiya-i-ortopediya': 'Травматолог',
  kosmetologiya: 'Косметолог',
  'plasticheskaya-xirurgiya': 'Пластический хирург',
  'eko-v-imidzhlab': 'Репродуктолог',
  gastroehnterolog: 'Гастроэнтеролог',
};
/** The same for one case of «До и после»: only the doctors who do this service. */
export function caseQuery(file: string, id: string): string | null {
  if (SERVICES.some((s) => s.id === file)) return `?service=${file}`;
  return file === 'brekety' ? bookingQuery('ortodonticheskaya-klinika') : bookingQuery(id);
}
export function bookingQuery(id: string, hasDoctors = true): string | null {
  if (id === 'imagekroha') return '?kids=1';
  if (BOOK_QUERY[id]) return '?q=' + encodeURIComponent(BOOK_QUERY[id]);
  const d = departments.find((x) => x.id === id);
  if (id === 'poliklinicheskoe-otdelenie' || id === 'diagnosticheskoe-otdelenie' || id === 'tsentr-onkologii') return `?group=${d?.group}`;
  // No doctors in the catalogue and no specialty word: booking goes through the administrator.
  return hasDoctors ? '?q=' + encodeURIComponent(deptName(id)) : null;
}

/** The clinic's directions, same order and names as in the list the client sent on 22.12.2026 (19 names: «ИмиджБрекетЛаб»
 *  stood in it twice). The home page, «Отделения» and «Услуги и цены» show exactly these.
 *  lead: one plain sentence for the card, condensed from the department's own text or price list; empty when the clinic
 *  has not sent anything about the department yet. */
export const CLINIC_DEPTS: { id: string; name: string; lead: string }[] = [
  { id: 'stomatologiya', name: 'Центр стоматологии и ЧЛХ', lead: 'Лечение, удаление, протезирование и имплантация зубов, челюстно-лицевая хирургия.' },
  { id: 'ortodonticheskaya-klinika', name: 'Ортодонтическая клиника «ИмиджБрекетЛаб»', lead: 'Исправление прикуса взрослым и детям: металлические и керамические брекеты, элайнеры, пластинки.' },
  { id: 'woman', name: 'Клиника женского здоровья', lead: 'Гинекология: консультация, осмотр, диагностика и лечение, ведение беременности.' },
  { id: 'urologiya', name: 'Клиника мужского здоровья', lead: 'Уролог: диагностика и лечение болезней мочеполовой системы, конфиденциально.' },
  { id: 'eko-v-imidzhlab', name: 'Клиника ЭКО и генетической диагностики', lead: 'Лечение бесплодия, программы ЭКО, генетическая диагностика эмбрионов, криобанк.' },
  { id: 'xirurgiya', name: 'Центр хирургии', lead: 'Операционный блок: абдоминальная хирургия, гинекология, урология, флебология.' },
  { id: 'diagnosticheskoe-otdelenie', name: 'Отделение томографии', lead: 'МРТ 1,5 Тл и КТ, а также УЗИ, рентген и функциональная диагностика.' },
  { id: 'travmatologiya-i-ortopediya', name: 'Центр травматологии и ортопедии', lead: 'Эндопротезирование тазобедренного, коленного и плечевого суставов, артроскопия, лечение травм.' },
  { id: 'plasticheskaya-xirurgiya', name: 'Клиника пластической хирургии', lead: 'Коррекция внешности, возрастных изменений и последствий травм.' },
  { id: 'kosmetologiya', name: 'Центр лазерной косметологии', lead: 'Врачебная косметология для лица и тела, для женщин и мужчин.' },
  { id: 'gastroehnterolog', name: 'Гастроэнтерологический центр', lead: 'Болезни желудка и кишечника: приём гастроэнтеролога, ФГДС, колоноскопия.' },
  { id: 'lor-otdelenie', name: 'ЛОР-отделение', lead: 'Болезни уха, горла и носа: приём, эндоскопия, операции.' },
  { id: 'tsentr-kardiologii', name: 'Центр кардиохирургии', lead: 'Коронарография, стентирование артерий сердца и сосудов, ЭКГ и холтер.' },
  { id: 'flebologicheskoe-otdelenie', name: 'Центр флебологии', lead: 'Лечение варикоза: лазерная коагуляция вен, склеротерапия, удаление вен.' },
  { id: 'poliklinicheskoe-otdelenie', name: 'Поликлиника', lead: 'Терапевт и узкие специалисты: осмотр, обследование и лечение.' },
  { id: 'imagekroha', name: 'Детская клиника «ИмиджКроха»', lead: 'Педиатр, детские специалисты и детская стоматология.' },
  { id: 'tsentr-nejrohirurgii', name: 'Центр нейрохирургии', lead: 'Грыжи дисков, стеноз, остеохондроз и другие болезни позвоночника.' },
  { id: 'klinika-zdorovya-i-dolgoletiya', name: 'Клиника здоровья и долголетия', lead: '' },
  { id: 'zubotehnicheskaya-laboratoriya', name: 'Зуботехническая лаборатория', lead: '' },
];
/** Departments with a page on the old site that are not in the client's list: linked under the list, so nothing is lost. */
export const OTHER_DEPTS: { id: string; name: string }[] = [
  { id: 'laboratornye-issledovaniya', name: 'Клинико-диагностическая лаборатория' },
  { id: 'meditsinskie-spravki', name: 'Медицинские справки' },
  { id: 'tsentr-onkologii', name: 'Центр онкологии' },
  { id: 'fizioterapiya', name: 'Физиотерапия' },
  { id: 'tsentr-sportivnoj-meditsiny', name: 'Центр спортивной медицины' },
  { id: 'tsentr-reabilitatsii', name: 'Центр реабилитации' },
];
export const clinicDeptName = (id: string) => [...CLINIC_DEPTS, ...OTHER_DEPTS].find((d) => d.id === id)?.name ?? deptName(id);

/** Cards for «Услуги и цены»: the clinic's departments with what is done there, doctors, price «от» and booking. */
export function clinicCards(doctorCount: (id: string) => number) {
  return CLINIC_DEPTS.flatMap(({ id, name, lead }) => {
    const d = departments.find((x) => x.id === id);
    if (!d) return [];
    const docs = doctorCount(id);
    const top = serviceTree(id).map((t) => t.title);
    const q = bookingQuery(id, docs > 0);
    return [{ id, name, lead, from: deptFromPrice(d), doctors: docs, services: deptServices(id).length, top, book: q === null ? null : `${pageHref('doctors')}${q}` }];
  });
}
