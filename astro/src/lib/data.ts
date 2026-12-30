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
import doctorYears from '../data/doctor-since.json';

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

/** Year the doctor graduated from the medical institute (src/data/doctor-since.json); experience counts from it. Null: the clinic gave no year. */
export const doctorSince = (d: Doctor): number | null => (doctorYears.years as Record<string, number | null>)[d.id] ?? null;

/** Children's doctor: works in the kids' clinic or the role says so. */
export const isKidsDoctor = (d: Doctor) => d.departments.includes('imagekroha') || /детск|педиатр|неонатолог/i.test(d.role);

// Specialty stems used to match a doctor with the visit lines of the price lists. A stem counts only as a word of its own:
// «хирург» is not «нейрохирург», «терапевт» is not «химиотерапевт». COMBINED win over the rest, then the first one in the role.
const COMBINED = ['гинеколог-репродуктолог', 'терапевт-кардиолог', 'андролог'];
/** How the price list writes a specialty when it differs from the role («врача-гинеколога-репродуктолога»; every ENT doctor is «отоларинголог»). */
const IN_PRICE: Record<string, string> = { 'гинеколог-репродуктолог': 'гинеколога-репродуктолога', 'терапевт-кардиолог': 'терапевта-кардиолога', 'оториноларинголог': 'отоларинголог' };
const SPEC_STEMS = ['ортодонт', 'стоматолог', 'гинеколог', 'уролог', 'кардиолог', 'терапевт', 'невролог', 'нейрохирург', 'эндокринолог', 'ревматолог', 'пульмонолог', 'инфекционист', 'гематолог', 'гастроэнтеролог', 'офтальмолог', 'отоларинголог', 'оториноларинголог', 'педиатр', 'косметолог', 'пластическ', 'челюстно-лицев', 'травматолог', 'хирург', 'рефлексотерапевт', 'фтизиатр'];
const at = (text: string, stem: string) => text.search(new RegExp(`(^|[^а-яё])${stem}`));
/** «Первичный приём…» everywhere; the new dental price list says «Консультация…» instead. */
export const isVisitItem = (name: string, deptId: string) => /первичн/i.test(name) || (['stomatologiya', 'ortodonticheskaya-klinika'].includes(deptId) && /^консультац/i.test(name));
const INITIALS = /[А-ЯЁ]\.\s?[А-ЯЁ]\./;
/** Paid visits: first visits, and the lines that name a doctor («Прием … Аренковой Л.Б.»). Promotional prices are not the price of the visit. */
const visitItems = departments.flatMap((dep) =>
  dep.prices.flatMap((pl) => pl.sections.flatMap((s) => s.items
    .filter((i) => i.price && !i.promo && !/повторн/i.test(i.name) && (isVisitItem(i.name, dep.id) || (INITIALS.test(i.name) && /при[её]м|консультац/i.test(i.name))))
    .map((i) => ({ ...i, dept: dep.id, kids: dep.id === 'imagekroha' || /детск|педиатр/i.test(i.name) })))),
);

/** Prices of a visit the clinic named for a doctor by hand; the price list has no line for them. Null: the price list has no visit for this specialist. */
const VISIT_PRICE: Record<string, number | null> = {
  // 29.12.2026
  'vizgalova-valentina-vladimirovna': 1700,
  'vinokurova-kristina-vyacheslavovna': 1700,
  'makarycheva-darya-aleksandrovna': 1700,
  // The clinic's «Акции» page: «Консультация врача терапевта (Седова Е.В.)»
  'sedova-ekaterina-valerevna': 1700,
  // Not a physician, so «врача-косметолога» is not her line; and a rehabilitation doctor the price list does not name.
  'pervushkina-viktoriya-eduardovna': null,
  'kuznetsov-ivan-ivanovich': null,
};

/** The line names this very doctor: the surname and both initials («Киселевой А.А.» is not Киселева Вита Владимировна). */
function isPersonal(d: Doctor, line: string) {
  const w = d.name.replace(/\(.*?\)/g, ' ').split(/\s+/).filter(Boolean);
  return w.some((surname, k) => {
    const [first, second] = w.filter((_, j) => j !== k);
    return !!second && new RegExp(`(^|[^а-яё])${surname.slice(0, Math.max(4, surname.length - 2))}[а-яё]*\\s+${first[0]}\\.\\s?${second[0]}\\.`, 'i').test(line);
  });
}
/** Whose price to show: children's when the doctor sees only children or their first specialty is a children's one, else adults'. */
const kidsPrice = (d: Doctor) => (d.departments.length > 0 && d.departments.every((x) => x === 'imagekroha')) || (/детск|педиатр/i.test(d.role.split(',')[0]) && !/взросл/i.test(d.role));

/** Price of the first visit to this doctor: named by the clinic, else from its price lists (the doctor's own line, then the specialty). */
export function firstVisitPrice(d: Doctor): number | null {
  if (d.id in VISIT_PRICE) return VISIT_PRICE[d.id];
  const kids = kidsPrice(d);
  const personal = visitItems.filter((i) => isPersonal(d, i.name));
  if (personal.length) return (personal.find((i) => i.kids === kids) ?? personal[0]).price;
  const role = d.role.toLowerCase().replace(/\s+[-–—]\s+/g, '-');
  const spec = COMBINED.find((s) => at(role, s) >= 0) ?? SPEC_STEMS.filter((s) => at(role, s) >= 0).toSorted((a, b) => at(role, a) - at(role, b))[0];
  if (!spec) return null;
  const stem = IN_PRICE[spec] ?? spec;
  const pool = visitItems.filter((i) => at(i.name.toLowerCase(), stem) >= 0 && !INITIALS.test(i.name) && i.kids === kids);
  const own = pool.filter((i) => d.departments.includes(i.dept));
  const list = own.length ? own : pool;
  const pick = list.find((i) => /кмн|к\.м\.н/i.test(i.name) === !!d.degree) ?? list[0];
  return pick?.price ?? null;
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
