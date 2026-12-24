// Site data shaping: doctors for cards and the catalogue, review topics, page addresses.
// Everything here only reads src/lib/*.
import { getImage } from 'astro:assets';
import {
  doctors, analyses, deptById, addresses, groups, doctorPhoto, roleLine, doctorSince, firstVisitPrice, isKidsDoctor, type Doctor, isVisitItem } from '../lib/data';
import { weekOf, nearest, type Week } from '../lib/schedule';
import { ratingFor, CLINIC_RATING } from '../lib/reviews';
import booking from '../data/booking.json';

export const base = import.meta.env.BASE_URL.replace(/\/$/, '');
/** Page addresses repeat the old WordPress ones (/kontakty.html, /urologiya.html, /<doctor>.html),
 *  so search engine positions, bookmarks and links from other sites keep working after the move. */
const PAGES = {
  home: '/', doctors: '/specialisty.html', reviews: '/reviews.html', services: '/otdeleniya.html',
  prices: '/ceny.html', labs: '/laboratornye-issledovaniya.html', scan: '/diagnostika.html', contacts: '/kontakty.html',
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
export const DAYS = ['Сегодня', 'Завтра', 'Послезавтра'];
/** The clinic's own booking window (Инфоклиника), the same address the old site opens by «Записаться на прием».
 *  Links with data-reserve open it in a dialog on ilab-clinic.ru and in a new tab anywhere else (Layout.astro). */
export const RESERVE = 'https://lk.ilab-clinic.ru/reservation?step=doc&initial=doc&embedded=1';
/** The doctor's own schedule in the same window (codes: scripts/booking-codes.mjs); null for doctors who are not in it. */
export const bookingHref = (id: string) => {
  const b = (booking.doctors as Record<string, { code: string; department: string }>)[id];
  return b ? `https://lk.ilab-clinic.ru/reservation?step=datetime&initial=doc&embedded=1&dcode=${b.code}&department=${b.department}` : null;
};
export const PHONE = '+7 (831) 420-55-55';
export const PHONE_HREF = 'tel:+78314205555';

export const initials = (name: string) => name.replace(/\(.*?\)/g, ' ').split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join('');
export const groupsOf = (d: Doctor) => [...new Set(d.departments.map((x) => deptById.get(x)?.group).filter((g): g is string => !!g))];
export const yearsWord = (n: number) => { const m10 = n % 10, m100 = n % 100; return m10 === 1 && m100 !== 11 ? 'год' : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? 'года' : 'лет'; };
export const doctorsWord = (n: number) => { const m10 = n % 10, m100 = n % 100; return m10 === 1 && m100 !== 11 ? 'врач' : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? 'врача' : 'врачей'; };

/** First-visit price; unlike lib's firstVisitPrice it also finds free first visits (price 0 in the price list). */
export function cVisitPrice(d: Doctor): number | null {
  const p = firstVisitPrice(d);
  if (p != null) return p;
  const role = d.role.toLowerCase();
  const items = d.departments.flatMap((id) => (deptById.get(id)?.prices ?? []).flatMap((pl) => pl.sections.flatMap((s) => s.items)).filter((i) => i.price === 0 && isVisitItem(i.name, id) && !/детск/i.test(i.name)));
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
/** Compact doctor record shared by the catalogue and the home page. */
export interface CDoc {
  id: string; name: string; role: string; href: string; photo: string | null; initials: string;
  groups: string[]; addresses: string[]; kids: boolean; price: number | null; since: number | null;
  /** Working hours by weekday, null when the clinic gives no schedule. */
  week: Week | null;
  /** The day «at» counts from (dayNumber). */
  today: number;
  /** Nearest free day (0 is today) with its times, and the times of the first three days. DEMO, see lib/schedule.ts. */
  at: number; times: string[]; near: string[][]; rating: { avg: number; count: number } | null;
  /** The clinic's own average, shown (and named so) on the cards of doctors who have no reviews yet. */
  clinicRating?: number;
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
          const week = weekOf(d.schedule);
          return {
            id: d.id, name: d.name, role: roleLine(d), href: doctorHref(d.id), photo, initials: initials(d.name),
            groups: groupsOf(d), addresses: d.addresses, kids: isKidsDoctor(d), price: cVisitPrice(d), since: doctorSince(d),
            week, ...nearest(d.id, week, Date.now()), rating: ratingFor(d.id), ...(ratingFor(d.id) ? {} : { clinicRating: CLINIC_RATING }),
            degree: /^доктор/i.test(d.degree) ? 'dmn' : /^кандидат/i.test(d.degree) ? 'kmn' : null, gender: genderOf(d.name), specs: specList(roleLine(d)),
          };
        }),
    ));
  }
  return cache.get(width)!;
}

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

// ---------- review topics: what patients mention most (keyword counting over the texts) ----------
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
