// Reviews from the clinic's own site (src/data/reviews.json, made by scripts/reviews-import.mjs). No other source is used:
// the client asked not to take reviews from ПроДокторов and the like. Surnames of patients are cut to an initial there.
import raw from '../data/reviews.json';

export interface Review {
  id: string;
  doctorId: string | null;
  name: string;
  date: string; // ISO yyyy-mm-dd
  rating: number;
  text: string;
}
const cleanName = (n: string) => (/^[\p{L}]{2,}/u.test(n) && !/^anonym/i.test(n) ? n[0].toUpperCase() + n.slice(1) : 'Пациент');
type Raw = { id: string; name: string; date: string; rating: number; text: string; doctorIds: string[] };
export const reviews: Review[] = (raw as Raw[]).map((r) => ({ id: r.id, name: cleanName(r.name), date: r.date, rating: r.rating, text: r.text, doctorId: r.doctorIds[0] ?? null }));

const byDoctor = new Map<string, Review[]>();
(raw as Raw[]).forEach((r, i) => r.doctorIds.forEach((id) => (byDoctor.get(id) ?? byDoctor.set(id, []).get(id)!).push(reviews[i])));

const average = (list: Review[]) => Math.round((list.reduce((s, r) => s + r.rating, 0) / list.length) * 10) / 10;
/** Average over all reviews on the clinic's site. */
export const CLINIC_RATING = average(reviews);
/** The clinic on Яндекс Карты (Казанское шоссе, 7 к1). The widget draws the live numbers itself; these are for the text beside it. */
export const YANDEX = { rating: 5.0, ratings: 2933, checked: '30 декабря 2026', widget: 'https://yandex.ru/maps-reviews-widget/1652043740?comments', reviews: 'https://yandex.ru/maps/org/imidzhlab/1652043740/reviews' };
export const ratingsWord = (n: number) => { const m10 = n % 10, m100 = n % 100; return m10 === 1 && m100 !== 11 ? 'оценка' : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? 'оценки' : 'оценок'; };
export const reviewsFor = (id: string) => byDoctor.get(id) ?? [];
/** The doctor's own rating; null when nobody has written about them yet (the page then shows the clinic's rating, named so). */
export function ratingFor(id: string): { avg: number; count: number } | null {
  const list = reviewsFor(id);
  return list.length ? { avg: average(list), count: list.length } : null;
}
export const reviewsWord = (n: number) => { const m10 = n % 10, m100 = n % 100; return m10 === 1 && m100 !== 11 ? 'отзыв' : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? 'отзыва' : 'отзывов'; };
export const ratingText = (n: number) => n.toLocaleString('ru-RU', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
export const formatDate = (iso: string) => new Date(iso + 'T12:00:00').toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' }).replace(' г.', '');
