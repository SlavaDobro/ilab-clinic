// Site data shaping: doctors for cards and the catalogue, the rule-based assistant, review topics, page addresses.
// Everything here only reads src/lib/*; the clinic's backend can later replace the rules with a real assistant.
import { getImage } from 'astro:assets';
import {
  doctors, departments, analyses, deptById, addresses, groups, doctorPhoto, roleLine, demoSlots, doctorSince, firstVisitPrice, isKidsDoctor, type Doctor,
} from '../lib/data';
import { scanZones, shortPriceName } from '../lib/featured';
import { ratingFor } from '../lib/reviews';

export const base = import.meta.env.BASE_URL.replace(/\/$/, '');
/** «Цены» is merged into «Услуги и цены», so prices points at /otdeleniya.html and /ceny.html forwards there.
 *  Page addresses repeat the old WordPress ones (/kontakty.html, /urologiya.html, /<doctor>.html),
 *  so search engine positions, bookmarks and links from other sites keep working after the move. */
const PAGES = {
  home: '/', doctors: '/specialisty.html', reviews: '/reviews.html', services: '/otdeleniya.html',
  prices: '/otdeleniya.html', labs: '/laboratornye-issledovaniya.html', scan: '/diagnostika.html', contacts: '/kontakty.html',
} as const;
export type PageKey = keyof typeof PAGES;
export const pageHref = (p: PageKey) => `${base}${PAGES[p]}`;
/** Departments and doctors live at the site root under their old slugs (the slug is the record id). */
export const deptHref = (id: string) => `${base}/${id}.html`;
export const doctorHref = (id: string) => `${base}/${id}.html`;
/** For islands that build department links themselves: __ID__ is replaced with the department id. */
export const DEPT_HREF_TEMPLATE = `${base}/__ID__.html`;
/** The laboratory department's address is the analyses page, so it has no department page of its own. */
export const LABS_DEPT = 'laboratornye-issledovaniya';
export const DAYS = ['Сегодня', 'Завтра', 'Пт, 12 дек'];
export const PHONE = '+7 (831) 420-55-55';
export const PHONE_HREF = 'tel:+78314205555';

export const initials = (name: string) => name.split(' ').slice(0, 2).map((p) => p[0]).join('');
export const groupsOf = (d: Doctor) => [...new Set(d.departments.map((x) => deptById.get(x)?.group).filter((g): g is string => !!g))];
export const yearsWord = (n: number) => { const m10 = n % 10, m100 = n % 100; return m10 === 1 && m100 !== 11 ? 'год' : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? 'года' : 'лет'; };
export const doctorsWord = (n: number) => { const m10 = n % 10, m100 = n % 100; return m10 === 1 && m100 !== 11 ? 'врач' : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? 'врача' : 'врачей'; };

/** First-visit price; unlike lib's firstVisitPrice it also finds free first visits (price 0 in the price list). */
export function cVisitPrice(d: Doctor): number | null {
  const p = firstVisitPrice(d);
  if (p != null) return p;
  const role = d.role.toLowerCase();
  const items = d.departments.flatMap((id) => deptById.get(id)?.prices ?? []).flatMap((pl) => pl.sections.flatMap((s) => s.items))
    .filter((i) => i.price === 0 && /первичн/i.test(i.name) && !/детск/i.test(i.name));
  const words = role.split(/[^а-яё]+/).filter((w) => w.length > 5).map((w) => w.slice(0, -1));
  const hit = items.find((i) => words.some((w) => i.name.toLowerCase().includes(w) && w !== 'стоматолог')) ?? items.find((i) => words.some((w) => i.name.toLowerCase().includes(w)));
  return hit ? 0 : null;
}

/** A doctor's role line split into separate specialties: «Врач-хирург, проктолог, врач УЗИ» → ['Хирург', 'Проктолог', 'Врач УЗИ']. */
export function specList(role: string): string[] {
  const out: string[] = [];
  for (let p of role.replace(/^\s*[СC]/, 'С').split(/[,;]|\.\s+(?=[А-ЯЁ])/)) {
    p = p.replace(/(^|\s)(к|д)\.?\s?м\.?\s?н\.?/gi, ' ').replace(/\s+(высшей|первой|второй|1|2)\s+(квалификационной\s+)?категории.*$/i, '').replace(/[.\s]+$/, '').trim();
    if (!p || /категори|квалификац|кандидат|доктор мед|доцент|профессор|заведующ|^зав\.|главный врач|^(образование|ординатор|взрослый|кдл|руководитель|внештатный|кабинета|по\s)/i.test(p)) continue;
    p = p.replace(/^врач\s*[-–—]?\s*/i, '').replace(/^[-–]\s*/, '').replace(/^[СC](?=томатолог)/, 'С').trim();
    if (/^(узи|узд|ультразвук|уз\s*диагност|уз-диагност)/i.test(p)) p = 'Врач УЗИ';
    else if (/^(лфк|спортивн|функциональн)/i.test(p)) p = 'Врач ' + p;
    p = p.replace(/\s+[–—]\s+/g, '-').replace(/\s*-\s*/g, '-').replace(/^(стоматолог|уролог|гинеколог)\s+(?=ортодонт|ортопед|терапевт|хирург|андролог|эндокринолог)/i, '$1-');
    if (!p || /^(член|ординатор|зав|кабинет|по\s)|отделени/i.test(p) || !/(лог|евт|ург|ист|онт|атр|ортопед|диагност|УЗИ|ЛФК|медицин|массаж|специалист|семейный)/i.test(p)) continue;
    p = (p[0].toUpperCase() + p.slice(1).toLowerCase()).replace(/(^|[\s-])(узи|узд|лфк|лор|чл[хx])(?=$|[\s-])/gi, (m) => m.toUpperCase());
    if (!out.includes(p)) out.push(p);
  }
  return out.length ? out : role.trim() ? [role.trim()] : [];
}
/** Compact doctor record shared by the assistant, the catalogue and the home page. */
export interface CDoc {
  id: string; name: string; role: string; href: string; photo: string | null; initials: string;
  groups: string[]; addresses: string[]; kids: boolean; price: number | null; since: number | null;
  day: string; times: string[]; rating: { avg: number; count: number } | null;
  degree: 'kmn' | 'dmn' | null; gender: 'f' | 'm' | null; specs: string[];
}

/** Gender for the «Врач: женщина / мужчина» filter, from the patronymic (the data has a few typos in it). */
const genderOf = (name: string): 'f' | 'm' | null => { const w = name.split(' '); return w.some((x) => /(вна|вана|вга|ична)$/.test(x)) ? 'f' : w.some((x) => /(вич|оглы)$/.test(x)) ? 'm' : null; };

const cache = new Map<number, Promise<CDoc[]>>();
export function compactDoctors(width = 360): Promise<CDoc[]> {
  if (!cache.has(width)) {
    cache.set(width, Promise.all(
      doctors
        .toSorted((a, b) => Number(!!b.photo) - Number(!!a.photo))
        .map(async (d) => {
          const img = doctorPhoto(d);
          const photo = img ? (await getImage({ src: img, width, format: 'webp', quality: 92 })).src : null;
          const s = demoSlots(d.id);
          return {
            id: d.id, name: d.name, role: roleLine(d), href: doctorHref(d.id), photo, initials: initials(d.name),
            groups: groupsOf(d), addresses: d.addresses, kids: isKidsDoctor(d), price: cVisitPrice(d), since: doctorSince(d),
            day: s.day, times: s.times, rating: ratingFor(d.id),
            degree: /^доктор/i.test(d.degree) ? 'dmn' : /^кандидат/i.test(d.degree) ? 'kmn' : null, gender: genderOf(d.name), specs: specList(roleLine(d)),
          };
        }),
    ));
  }
  return cache.get(width)!;
}

// ---------- specialties: complaint → which doctor people usually start with ----------
// Rules mirror components/SmartSearch.svelte. A hint, not a diagnosis.
export interface Spec { id: string; stem: string; gen: string; nom: string; re: string; related: { name: string; price: number; kind: 'svc' | 'lab' }[] }

const allPrices = departments.flatMap((d) => d.prices.flatMap((pl) => pl.sections.flatMap((s) => s.items))).filter((i) => i.price && i.price > 0);
function related(svc: [RegExp, string?][], lab: [RegExp, string?][] = []) {
  const out: Spec['related'] = [];
  for (const [re, label] of svc) { const hit = allPrices.find((i) => re.test(i.name)); if (hit) out.push({ name: label ?? shortPriceName(hit.name), price: hit.price!, kind: 'svc' }); }
  for (const [re, label] of lab) { const hit = analyses.find((i) => re.test(i.name) && i.price); if (hit) out.push({ name: label ?? hit.name, price: hit.price!, kind: 'lab' }); }
  return out;
}
const BLOOD: [RegExp, string] = [/Общеклинический развернутый анализ крови/i, 'Общий анализ крови с СОЭ'];

const SPEC_DEFS: { id: string; stem: string; gen: string; nom: string; re: RegExp; svc: [RegExp, string?][]; lab?: [RegExp, string?][] }[] = [
  { id: 'neuro', stem: 'невролог', gen: 'невролога', nom: 'Невролог', re: /голов.*(бол|круж)|(бол|круж).*голов|мигрен|онемен|бессонниц|не могу уснуть|спин|поясниц|шея|шею|невролог/,
    svc: [[/МРТ головного мозга, 1/i, 'МРТ головного мозга'], [/позвоночника \(один отдел\)/i, 'МРТ одного отдела позвоночника']], lab: [BLOOD] },
  { id: 'cardio', stem: 'кардиолог', gen: 'кардиолога', nom: 'Кардиолог', re: /давлени|сердц|сердеч|одышк|в груди|кардиолог/,
    svc: [[/^Электрокардиограмма \(ЭКГ\)$/i, 'ЭКГ'], [/^Суточное холтеровское/i, 'Суточный Холтер'], [/Эхокардиография/i, 'УЗИ сердца']], lab: [[/холестерина общего/i, 'Холестерин общий']] },
  { id: 'ent', stem: 'оларинголог', gen: 'ЛОР-врача', nom: 'ЛОР-врач', re: /горл|(^|\s)(нос|носа|ухо|уши|ушах|ухе)|насморк|пазух|заложен|(^|\s)лор/,
    svc: [[/^КТ придаточных пазух/i, 'КТ пазух носа'], [/промывание небных миндалин \(вакумное/i, 'Промывание миндалин']], lab: [BLOOD] },
  { id: 'therapist', stem: 'терапевт', gen: 'терапевта', nom: 'Терапевт', re: /кашел|кашля|температур|простуд|слабост|орви|терапевт/,
    svc: [[/^Электрокардиограмма \(ЭКГ\)$/i, 'ЭКГ']], lab: [BLOOD, [/уровня глюкозы/i, 'Глюкоза крови']] },
  { id: 'dent', stem: 'стоматолог', gen: 'стоматолога', nom: 'Стоматолог', re: /зуб|десн|челюст|прикус|стоматолог/,
    svc: [[/Air-Flow \(пескоструем\) с 1-й челюсти/i, 'Профгигиена Air-Flow, 1 челюсть'], [/пломбой светового отверждения/i, 'Пломба светового отверждения']] },
  { id: 'trauma', stem: 'травматолог', gen: 'травматолога-ортопеда', nom: 'Травматолог-ортопед', re: /колен|сустав|плеч|локот|перелом|растяжен|травм|вывих|ортопед/,
    svc: [[/МРТ коленного сустава/i, 'МРТ коленного сустава'], [/^УЗИ сустава$/i, 'УЗИ сустава'], [/^Рентгенография плечевого сустава/i, 'Рентген плечевого сустава']] },
  { id: 'gastro', stem: 'гастроэнтеролог', gen: 'гастроэнтеролога', nom: 'Гастроэнтеролог', re: /живот|желуд|изжог|тошнот|кишечн|стул|гастро/,
    svc: [[/^УЗИ органов брюшной полости и почек/i, 'УЗИ брюшной полости и почек']], lab: [[/Helicobacter/i, 'Дыхательный тест на хеликобактер'], [/аланинаминотрансферазы/i, 'АлАТ']] },
  { id: 'gyn', stem: 'гинеколог', gen: 'гинеколога', nom: 'Гинеколог', re: /беремен|месячн|цикл|выделени|молочн|грудь|гинеколог/,
    svc: [[/^УЗИ органов малого таза$/i, 'УЗИ малого таза'], [/^УЗИ молочных желез/i, 'УЗИ молочных желёз']], lab: [[/ФЕМОФЛОР/i, 'Фемофлор-скрин']] },
  { id: 'uro', stem: 'уролог', gen: 'уролога', nom: 'Уролог', re: /мочеисп|почк|простат|потенц|уролог/,
    svc: [[/^УЗИ почек$/i, 'УЗИ почек']], lab: [[/PSA\/ПСА общий/i, 'ПСА общий']] },
  { id: 'derm', stem: 'дермат', gen: 'дерматолога', nom: 'Дерматолог', re: /кож|сып|прыщ|акне|родинк|зуд|дерматолог/,
    svc: [[/Консультация врача перед проведением аппаратного удаления новообразования/i, 'Консультация перед удалением новообразования']], lab: [[/IgE общий/i, 'IgE общий']] },
  { id: 'endo', stem: 'эндокринолог', gen: 'эндокринолога', nom: 'Эндокринолог', re: /щитовид|сахар|диабет|лишн\S* вес|гормон|эндокринолог/,
    svc: [], lab: [[/тироксина свободного/i, 'Т4 свободный'], [/уровня глюкозы/i, 'Глюкоза крови'], [/уровня инсулина/i, 'Инсулин']] },
  { id: 'phleb', stem: 'флеболог', gen: 'флеболога', nom: 'Флеболог', re: /(^|\s)вен|варикоз|отек|отёк|тяжесть в ногах|флеболог/,
    svc: [[/Триплексное сканирование вен нижних конечностей/i, 'УЗИ вен ног']] },
  { id: 'eye', stem: 'офтальмолог', gen: 'офтальмолога', nom: 'Офтальмолог', re: /глаз|зрени|офтальмолог|окулист/, svc: [] },
  { id: 'kids', stem: 'педиатр', gen: 'педиатра', nom: 'Педиатр', re: /ребен|ребён|малыш|сын|дочь|дочк|педиатр|детск/, svc: [[/Первичный прием \(осмотр, консультация\) врача-педиатра$/i, 'Первичный приём педиатра']], lab: [BLOOD] },
];

export const specs = (): Spec[] =>
  SPEC_DEFS.map((s) => ({ id: s.id, stem: s.stem, gen: s.gen, nom: s.nom, re: s.re.source, related: related(s.svc, s.lab ?? []) }));

/** Most popular analyses for the "сдать анализы" scenario (real prices). */
export const popularLabs = () =>
  ([
    [/Общеклинический развернутый анализ крови/i, 'Общий анализ крови с СОЭ'],
    [/уровня глюкозы/i, 'Глюкоза'],
    [/холестерина общего/i, 'Холестерин общий'],
    [/тироксина свободного/i, 'Т4 свободный'],
    [/витамина D/i, 'Витамин D'],
    [/железа сыворотки/i, 'Железо сыворотки'],
  ] as [RegExp, string][]).map(([re, name]) => ({ name, price: analyses.find((a) => re.test(a.name))?.price ?? null })).filter((x) => x.price);

/** Everything the assistant widget needs, serialisable to the client. */
export async function assistantData() {
  const docs = await compactDoctors(200);
  return {
    doctors: docs,
    specs: specs(),
    zones: scanZones(),
    labs: popularLabs(),
    indexUrl: `${base}/search-index.json`,
    doctorsUrl: pageHref('doctors'),
    scanUrl: pageHref('scan'),
    labsUrl: pageHref('labs'),
    pricesUrl: pageHref('prices'),
  };
}
export type AssistantData = Awaited<ReturnType<typeof assistantData>>;

// ---------- review topics: what patients mention most (keyword counting over the demo texts) ----------
export const TOPICS: { id: string; title: string; re: string }[] = [
  { id: 'attentive', title: 'Внимательный врач', re: 'внимательн|выслушал|вдумчив|подробн' },
  { id: 'explain', title: 'Всё объяснили', re: 'объясни|объясня|рассказ|простыми словами|понятн' },
  { id: 'painless', title: 'Без боли', re: 'без боли|не почувствова|анестези|не беспокоит' },
  { id: 'noqueue', title: 'Без очереди', re: 'без очеред|вовремя|в назначенное время|не надо долго ждать|удобное время' },
  { id: 'kids', title: 'Подход к детям', re: 'ребён|ребен|сын|дочк|подрост|прививк|игров' },
  { id: 'fast', title: 'Быстрые результаты', re: 'в тот же день|на следующий день|результаты пришли|прислали' },
];
export function topicCounts(texts: string[]) {
  return TOPICS.map((t) => { const re = new RegExp(t.re, 'i'); return { ...t, count: texts.filter((x) => re.test(x)).length }; })
    .filter((t) => t.count > 0).sort((a, b) => b.count - a.count);
}

export { addresses, groups };
