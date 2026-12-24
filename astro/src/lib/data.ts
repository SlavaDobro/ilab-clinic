// Typed access to the content extracted from the old site (src/data/*.json).
// Field names follow the future WordPress fields (see docs/requirements.md, section 8).
import type { ImageMetadata } from 'astro';
import addressesJson from '../data/addresses.json';
import groupsJson from '../data/groups.json';
import departmentsJson from '../data/departments.json';
import doctorsJson from '../data/doctors.json';
import servicesJson from '../data/services.json';
import analysesJson from '../data/analyses.json';
import promosJson from '../data/promos.json';
import priceUpdates from '../data/price-updates.json';

export interface Address { id: string; title: string; full: string; phone: string; hours: string; note?: string; /** One of the three clinics in the top line and in booking. */ main?: boolean; /** «Имидж Стоматология»: dentistry only. */ dental?: boolean }
export interface Group { id: string; title: string }
export interface PriceItem { name: string; price: number | null; from?: boolean; promo?: boolean; priceText?: string | null }
export interface PriceList { source: string; title: string; sections: { title: string; items: PriceItem[] }[] }
export interface Department { id: string; title: string; group: string; html: string; prices: PriceList[]; services: string[]; doctors: string[]; oldUrl: string }
export interface Doctor {
  id: string; name: string; role: string; degree: string; departments: string[]; addresses: string[]; photo: string | null;
  quote: string; bio: string[]; schedule: string[]; accreditation: string[]; education: string[]; infoclinicaIds: string[]; oldUrl: string | null; hasPage: boolean;
}
export interface Service { id: string; title: string; department: string | null; parent: string | null; intro: string; html: string; oldUrl: string }
export interface Analysis { id: string; name: string; section: string; price: number | null }
export interface Promo { id: string; title: string; section: string; price: number | null; priceText: string | null }

export const addresses = addressesJson as Address[];
export const groups = groupsJson as Group[];

// ---------- the clinic's directions (list approved by the client on 22.12.2026) ----------
// The backup has 21 departments. The client's list also has ЭКО, gastroenterology, longevity and the dental laboratory:
// the first two are put together from the clinic's own pages and prices, the other two have no texts or prices yet.
const oldDepts = departmentsJson as Department[];
const oldServices = servicesJson as Service[];
const serviceHtml = (id: string) => oldServices.find((s) => s.id === id)?.html ?? '';
/** ЭКО programmes, cryobank and egg banking stood in the gynaecology price list; now they belong to the ЭКО clinic. */
const EKO_PRICES = /^(ВСПОМОГАТЕЛЬНЫЕ РЕПРОДУКТИВНЫЕ|КРИОБАНК|БАНКИНГ)/i;
const EKO_SERVICES = ['analizy-pered-eko-po-oms', 'eko-po-oms-dlya-inogorodnih', 'inseminaciya', 'lazernyj-hetching', 'obsledovanie-pered-vrt', 'predimplantatsionnaya-geneticheskaya-diagnostika', 'prichiny-zhenskogo-besplodiya', 'reproduktologiyalechenie-besplodiya'];
const GASTRO_SERVICES = ['endoskopicheskie-issledovaniya', 'fgds', 'kolonoskopiya'];

/** Doctors stand in the departments they had on the old site, plus the direction their specialty names. */
const BY_SPECIALTY: [string, RegExp][] = [
  ['eko-v-imidzhlab', /репродуктолог|эмбриолог/i],
  ['gastroehnterolog', /гастроэнтеролог|эндоскопист/i],
  ['lor-otdelenie', /отоларинголог|оториноларинголог|(^|[^а-яё])лор([^а-яё]|$)/i],
  ['tsentr-nejrohirurgii', /нейрохирург/i],
  ['tsentr-kardiologii', /кардиолог|кардиохирург|эндоваскуляр/i],
  ['flebologicheskoe-otdelenie', /флеболог/i],
  ['ortodonticheskaya-klinika', /ортодонт/i],
  ['travmatologiya-i-ortopediya', /травматолог/i],
];
export const doctors = (doctorsJson as Doctor[]).map((d) => {
  const kidsOnly = d.departments.length > 0 && d.departments.every((x) => x === 'imagekroha');
  const more = kidsOnly ? [] : BY_SPECIALTY.filter(([id, re]) => re.test(d.role) && !d.departments.includes(id)).map(([id]) => id);
  return more.length ? { ...d, departments: [...d.departments, ...more] } : d;
});
export const services = oldServices
  // These pages became the departments themselves or have a page of their own (/eko-po-oms.html).
  .filter((s) => !['eko-v-imidzhlab', 'gastroehnterolog', 'eko-po-oms'].includes(s.id))
  .map((s) => (EKO_SERVICES.includes(s.id) ? { ...s, department: 'eko-v-imidzhlab' } : GASTRO_SERVICES.includes(s.id) ? { ...s, department: 'gastroehnterolog' } : s));

const priceLists = priceUpdates.departments as Record<string, PriceList[]>;
const womanPrices = oldDepts.find((d) => d.id === 'woman')?.prices ?? [];
const splitPrices = (eko: boolean) => womanPrices.map((pl) => ({ ...pl, sections: pl.sections.filter((s) => EKO_PRICES.test(s.title) === eko) }));
const newDept = (id: string, title: string, group: string, html = '', prices: PriceList[] = []): Department => ({ id, title, group, html, prices, services: [], doctors: [], oldUrl: `/${id}.html` });
const inDept = (id: string) => ({ services: services.filter((s) => s.department === id).map((s) => s.id), doctors: doctors.filter((d) => d.departments.includes(id)).map((d) => d.id) });
export const departments: Department[] = [
  ...oldDepts.map((d) => ({ ...d, prices: d.id === 'woman' ? splitPrices(false) : priceLists[d.id] ?? d.prices })),
  newDept('eko-v-imidzhlab', 'Клиника ЭКО и генетической диагностики', 'vzroslym', serviceHtml('eko-v-imidzhlab'), splitPrices(true)),
  newDept('gastroehnterolog', 'Гастроэнтерологический центр', 'vzroslym', serviceHtml('gastroehnterolog')),
  newDept('klinika-zdorovya-i-dolgoletiya', 'Клиника здоровья и долголетия', 'vosstanovlenie'),
  newDept('zubotehnicheskaya-laboratoriya', 'Зуботехническая лаборатория', 'stomatologiya'),
].map((d) => ({ ...d, ...inDept(d.id) }));
export const analyses = (analysesJson as { items: Analysis[] }).items;
export const promos = (promosJson as { items: Promo[] }).items;

export const deptById = new Map(departments.map((d) => [d.id, d]));
export const doctorById = new Map(doctors.map((d) => [d.id, d]));
export const addressById = new Map(addresses.map((a) => [a.id, a]));

// Short, patient-facing names for departments (the old titles are long or internal).
const SHORT: Record<string, string> = {
  'diagnosticheskoe-otdelenie': 'МРТ, КТ и УЗИ',
  'laboratornye-issledovaniya': 'Анализы',
  stomatologiya: 'Стоматология и ЧЛХ',
  'ortodonticheskaya-klinika': 'Ортодонтия ИмиджБрекетЛаб',
  'poliklinicheskoe-otdelenie': 'Терапия и узкие специалисты',
  woman: 'Женское здоровье',
  urologiya: 'Мужское здоровье',
  'tsentr-kardiologii': 'Кардиология',
  'lor-otdelenie': 'ЛОР',
  'meditsinskie-spravki': 'Медицинские справки',
  imagekroha: 'Детская клиника ИмиджКроха',
  xirurgiya: 'Хирургия',
  'tsentr-nejrohirurgii': 'Нейрохирургия',
  'flebologicheskoe-otdelenie': 'Флебология',
  'travmatologiya-i-ortopediya': 'Травматология и ортопедия',
  'tsentr-onkologii': 'Химиотерапия',
  'plasticheskaya-xirurgiya': 'Пластическая хирургия',
  kosmetologiya: 'Косметология',
  fizioterapiya: 'Физиотерапия',
  'tsentr-reabilitatsii': 'Реабилитация',
  'tsentr-sportivnoj-meditsiny': 'Спортивная медицина',
  'eko-v-imidzhlab': 'ЭКО и генетическая диагностика',
  gastroehnterolog: 'Гастроэнтерология',
  'klinika-zdorovya-i-dolgoletiya': 'Здоровье и долголетие',
  'zubotehnicheskaya-laboratoriya': 'Зуботехническая лаборатория',
};
export const deptName = (id: string) => SHORT[id] ?? deptById.get(id)?.title ?? id;
export const groupDepartments = (groupId: string) => departments.filter((d) => d.group === groupId);

// Doctor photos live in src/assets/doctors so Astro can optimize them.
const photos = import.meta.glob<{ default: ImageMetadata }>('../assets/doctors/*.jpg', { eager: true });
export function doctorPhoto(d: Doctor): ImageMetadata | null {
  if (!d.photo) return null;
  return photos[`../assets/doctors/${d.photo}`]?.default ?? null;
}

export const rub = (n: number | null | undefined) => (n == null ? '' : n === 0 ? 'Бесплатно' : new Intl.NumberFormat('ru-RU').format(n) + ' ₽');

/** Lowest price in a department ("от 1 200 ₽"). */
export function deptFromPrice(d: Department): number | null {
  let min: number | null = null;
  for (const pl of d.prices) for (const s of pl.sections) for (const it of s.items) if (it.price && it.price >= 300 && (min === null || it.price < min)) min = it.price;
  return min;
}

/** Short first name + patronymic for friendly mentions: "Сергей Евгеньевич". */
export const nameParts = (name: string) => {
  const [last, ...rest] = name.split(' ');
  return { last, given: rest.join(' ') };
};

/** Clean role for cards: drop degree duplicates, capitalize. */
export function roleLine(d: Doctor) {
  const r = d.role.replace(/^(кандидат|доктор) медицинских наук,?\s*/i, '').replace(/^(к|д)\.?\s?м\.?\s?н\.?,?\s*/i, '').trim();
  return r ? r[0].toUpperCase() + r.slice(1) : '';
}

/** Year the doctor started practising: the earliest year in the education list. The clinic confirms it. */
export function doctorSince(d: Doctor): number | null {
  const years = d.education.flatMap((e) => [...e.matchAll(/\b(19[5-9]\d|20[0-2]\d)\b/g)].map((m) => +m[1]));
  return years.length ? Math.min(...years) : null;
}

/** Children's doctor: works in the kids' clinic or the role says so. */
export const isKidsDoctor = (d: Doctor) => d.departments.includes('imagekroha') || /детск|педиатр|неонатолог/i.test(d.role);

// Specialty stems used to match a doctor with the "first visit" line of the price lists.
const SPEC_STEMS = ['ортодонт', 'стоматолог', 'гинеколог-репродуктолог', 'гинеколог', 'андролог', 'уролог', 'терапевт-кардиолог', 'кардиолог', 'терапевт', 'невролог', 'нейрохирург', 'эндокринолог', 'ревматолог', 'пульмонолог', 'инфекционист', 'гематолог', 'гастроэнтеролог', 'офтальмолог', 'педиатр', 'косметолог', 'пластическ', 'хирург', 'рефлексотерапевт', 'фтизиатр'];
/** «Первичный приём…» everywhere; the new dental price list says «Консультация…» instead. */
export const isVisitItem = (name: string, deptId: string) => /первичн/i.test(name) || (['stomatologiya', 'ortodonticheskaya-klinika'].includes(deptId) && /^консультац/i.test(name));
const firstVisitItems = departments.flatMap((dep) =>
  dep.prices.flatMap((pl) => pl.sections.flatMap((s) => s.items.filter((i) => i.price && isVisitItem(i.name, dep.id)).map((i) => ({ ...i, dept: dep.id })))),
);

/** Price of the first visit to this doctor, from the clinic's price lists (by surname, then by specialty). */
export function firstVisitPrice(d: Doctor): number | null {
  const surname = d.name.split(' ')[0];
  const stem = surname.slice(0, Math.max(4, surname.length - 2));
  const personal = firstVisitItems.find((i) => new RegExp(`(^|[^а-яё])${stem}`, 'i').test(i.name));
  if (personal) return personal.price;
  const role = d.role.toLowerCase();
  const spec = SPEC_STEMS.find((s) => role.includes(s));
  if (!spec) return null;
  const kids = isKidsDoctor(d);
  const pool = firstVisitItems.filter((i) => i.name.toLowerCase().includes(spec) && !/[А-ЯЁ]\.[А-ЯЁ]\./.test(i.name) && /детск/i.test(i.name) === kids);
  const own = pool.filter((i) => d.departments.includes(i.dept));
  const list = own.length ? own : pool;
  const degree = !!d.degree;
  const pick = list.find((i) => /кмн|к\.м\.н/i.test(i.name) === degree) ?? list[0];
  return pick?.price ?? null;
}

export const DEMO_DAYS = ['Сегодня', 'Завтра', 'Послезавтра', 'Через 3 дня'];
/**
 * DEMO ONLY: deterministic "nearest free slots" so the design can show the booking flow.
 * The clinic's backend replaces this with real Infoclinica schedule data.
 */
export function demoSlots(seed: string, count = 3) {
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const day = DEMO_DAYS[h % 3];
  const out: string[] = [];
  let t = 9 * 60 + (h % 18) * 30;
  // The clinics close at 20:00: the last visit starts at 19:30.
  for (let i = 0; i < count && t <= 19 * 60 + 30; i++) {
    out.push(`${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`);
    t += 30 + ((h >>> (i + 2)) % 3) * 30;
  }
  return { day, times: out };
}

/** DEMO ONLY: two weeks of times for the doctor page. The day shown in the catalogue keeps the same times; some days are full.
 *  A doctor free today has the same times tomorrow: when today's times have passed, the catalogue offers tomorrow. */
export function demoTimes(seed: string, count = 14): string[][] {
  const first = demoSlots(seed);
  return Array.from({ length: count }, (_, i) => {
    if (DEMO_DAYS[i] === first.day || (i === 1 && first.day === DEMO_DAYS[0])) return demoSlots(seed, 6).times;
    return (seed.length + i) % 4 === 0 ? [] : demoSlots(seed + i, 6).times;
  });
}

// ---------- search index ----------
export interface SearchItem { k: 'svc' | 'doc' | 'dept' | 'price' | 'lab'; t: string; s?: string; h: string; p?: number | null }

export function searchIndex(base: string, docHref: (d: Doctor) => string): SearchItem[] {
  const items: SearchItem[] = [];
  for (const d of departments) items.push({ k: 'dept', t: deptName(d.id), s: d.title !== deptName(d.id) ? d.title : groups.find((g) => g.id === d.group)?.title, h: `${base}${d.oldUrl}` });
  for (const d of doctors) items.push({ k: 'doc', t: d.name, s: roleLine(d), h: docHref(d) });
  // Services have no pages of their own yet: a service opens its department (or the list of departments).
  for (const s of services) items.push({ k: 'svc', t: s.title, s: s.department ? deptName(s.department) : undefined, h: s.department ? `${base}/${s.department}.html` : `${base}/otdeleniya.html` });
  for (const d of departments)
    for (const pl of d.prices)
      for (const sec of pl.sections)
        for (const it of sec.items) if (it.price != null) items.push({ k: 'price', t: it.name, s: deptName(d.id), h: `${base}${d.oldUrl}#prices`, p: it.price });
  for (const a of analyses) items.push({ k: 'lab', t: a.name, s: 'Анализы', h: `${base}/laboratornye-issledovaniya.html#prices`, p: a.price });
  return items;
}
