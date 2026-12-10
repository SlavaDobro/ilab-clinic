// Direction B "Приложение": data shaping for the app-like pages. Reads lib/* only, never writes.
import { getImage } from 'astro:assets';
import { type Doctor, deptById, deptName, addressById, doctorPhoto, roleLine, demoSlots, doctorSince, firstVisitPrice, isKidsDoctor } from '../../lib/data';
import { PREVIEW_DOCTOR } from '../../lib/featured';
import { ratingFor } from '../../lib/reviews';

export const base = import.meta.env.BASE_URL.replace(/\/$/, '');
export const url = {
  home: `${base}/preview/b.html`,
  doctors: `${base}/preview/b-doctors.html`,
  doctor: `${base}/preview/b-doctor.html`,
  reviews: `${base}/preview/b-reviews.html`,
};
export const PHONE = '+7 (831) 420-55-55';
export const PHONE_HREF = 'tel:+78314205555';

export const docHref = (id: string) => (id === PREVIEW_DOCTOR ? url.doctor : `${base}/${id}.html`);
export const initials = (name: string) => name.split(' ').slice(0, 2).map((p) => p[0]).join('');
export const shortName = (name: string) => {
  const [last, first, middle] = name.split(' ');
  return [last, first ? first[0] + '.' : '', middle ? middle[0] + '.' : ''].filter(Boolean).join(' ');
};
export const groupsOf = (d: Doctor) => [...new Set(d.departments.map((x) => deptById.get(x)?.group).filter((g): g is string => !!g))];

export const plural = (n: number, one: string, few: string, many: string) => {
  const m10 = n % 10, m100 = n % 100;
  return m10 === 1 && m100 !== 11 ? one : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? few : many;
};
export const yearsText = (n: number) => `${n} ${plural(n, 'год', 'года', 'лет')}`;

// DEMO schedule. The nearest slot shown in lists is the first slot of the booking picker,
// so a patient who taps "10:30" in a list finds 10:30 in the picker.
export const DAY_LABELS = ['Сегодня', 'Завтра', 'Пт, 12 дек', 'Сб, 13 дек'];
export interface BDay { id: string; label: string; times: string[] }
export function bookingDays(id: string): BDay[] {
  const s = demoSlots(id, 6);
  const k = DAY_LABELS.indexOf(s.day);
  return DAY_LABELS.map((label, i) => ({ id: `d${i}`, label, times: i < k ? [] : i === k ? s.times : demoSlots(id + i, 6).times }));
}
export const nearest = (id: string) => { const s = demoSlots(id, 3); return { day: s.day, time: s.times[0], dayIndex: DAY_LABELS.indexOf(s.day) }; };

export interface BDoc {
  id: string; name: string; short: string; role: string; degree: string; href: string;
  thumb: string | null; photo: string | null; initials: string;
  groups: string[]; depts: string[]; addresses: { id: string; title: string }[];
  kids: boolean; price: number | null; exp: number | null;
  rating: { avg: number; count: number } | null;
  next: { day: string; time: string; dayIndex: number }; days: BDay[]; quote: string;
}

const YEAR = 2026;
export async function toBDoc(d: Doctor, opts: { photo?: boolean } = {}): Promise<BDoc> {
  const img = doctorPhoto(d);
  const thumb = img ? (await getImage({ src: img, width: 112, height: 112, fit: 'cover', position: 'top', format: 'webp' })).src : null;
  const photo = img && opts.photo ? (await getImage({ src: img, width: 440, format: 'webp' })).src : null;
  const since = doctorSince(d);
  return {
    id: d.id,
    name: d.name,
    short: shortName(d.name),
    role: roleLine(d),
    degree: d.degree,
    href: docHref(d.id),
    thumb,
    photo,
    initials: initials(d.name),
    groups: groupsOf(d),
    depts: d.departments.map(deptName),
    addresses: d.addresses.map((a) => addressById.get(a)).filter((a): a is NonNullable<typeof a> => !!a).map((a) => ({ id: a.id, title: a.title })),
    kids: isKidsDoctor(d),
    price: firstVisitPrice(d) ?? doctorPrices(d).find((p) => /первичн/i.test(p.name))?.price ?? null,
    exp: since ? YEAR - since : null,
    rating: ratingFor(d.id),
    next: nearest(d.id),
    days: bookingDays(d.id),
    quote: d.quote,
  };
}

/** Sort: doctors with a photo first, then by the nearest free slot. */
export const byNearest = (a: BDoc, b: BDoc) =>
  Number(!!b.thumb) - Number(!!a.thumb) || a.next.dayIndex - b.next.dayIndex || a.next.time.localeCompare(b.next.time);

/** Prices for the doctor's "Цены" tab: personal lines first, then visits of the same specialty in the doctor's departments. */
export function doctorPrices(d: Doctor) {
  const surname = d.name.split(' ')[0];
  const stem = surname.slice(0, Math.max(4, surname.length - 2));
  const items = d.departments.flatMap((id) => (deptById.get(id)?.prices ?? []).flatMap((pl) => pl.sections.flatMap((s) => s.items))).filter((i) => i.price != null);
  const role = d.role.toLowerCase();
  const spec = (role.match(/[а-яё]+-?[а-яё]+$/)?.[0] ?? '').split('-').pop() ?? '';
  const specStem = spec.slice(0, Math.max(5, spec.length - 2));
  const personal = items.filter((i) => new RegExp(`(^|[^а-яё])${stem}`, 'i').test(i.name));
  const visits = specStem ? items.filter((i) => i.name.toLowerCase().includes(specStem) && !personal.includes(i)) : [];
  const out: { name: string; price: number }[] = [];
  for (const i of [...personal, ...visits]) {
    const name = i.name.replace(/\s+/g, ' ').trim();
    if (!out.some((o) => o.name === name)) out.push({ name, price: i.price! });
    if (out.length >= 8) break;
  }
  return out;
}
