// Clinic ratings on review platforms, copied by hand from the platforms' public pages (no review texts are copied).
// Update the numbers and RATINGS_CHECKED together. 2ГИС did not open from the dev machine, so its rating is still empty.
export type PlatformId = 'yandex' | 'prodoctorov' | '2gis';
export interface Platform {
  id: PlatformId;
  name: string;
  /** Rating out of 5 and the number of ratings, or null while unknown. */
  rating: number | null;
  count: number | null;
  /** Plural forms for the count: one, few, many. */
  countWord: [string, string, string];
  /** What the numbers cover, for the title attribute and the notes. */
  detail: string;
  href: string;
}

export const RATINGS_CHECKED = 'декабрь 2026';

const weighted = (parts: [number, number][]) => {
  const count = parts.reduce((s, [, c]) => s + c, 0);
  return { rating: Math.round((parts.reduce((s, [r, c]) => s + r * c, 0) / count) * 10) / 10, count };
};
// Яндекс Карты: two clinic cards. ПроДокторов: three clinics of the «ИмиджЛаб» network.
const yandex = weighted([[5.0, 2925], [4.9, 515]]);
const prodoctorov = weighted([[4.8, 1146], [4.7, 205], [4.3, 174]]);

export const PLATFORMS: Platform[] = [
  { id: 'yandex', name: 'Яндекс Карты', ...yandex, countWord: ['оценка', 'оценки', 'оценок'], detail: 'Казанское ш., 7 к1: 5,0 (2925 оценок); ул. Новая, 28: 4,9 (515 оценок)', href: 'https://yandex.ru/maps/org/imidzhlab/1652043740/reviews/' },
  { id: 'prodoctorov', name: 'ПроДокторов', ...prodoctorov, countWord: ['отзыв', 'отзыва', 'отзывов'], detail: 'Казанское шоссе: 4,8 (1146); «ИмиджКроха»: 4,7 (205); ул. Новая: 4,3 (174)', href: 'https://prodoctorov.ru/nnovgorod/set/487-imidzh-lab/' },
  { id: '2gis', name: '2ГИС', rating: null, count: null, countWord: ['отзыв', 'отзыва', 'отзывов'], detail: 'Рейтинг ещё не внесён', href: 'https://2gis.ru/n_novgorod/firm/70000001018958041' },
];

/** Average over the platforms with a known rating, weighted by the number of ratings. */
export const overall = (() => {
  const known = PLATFORMS.filter((p) => p.rating != null && p.count != null) as (Platform & { rating: number; count: number })[];
  return weighted(known.map((p) => [p.rating, p.count]));
})();
