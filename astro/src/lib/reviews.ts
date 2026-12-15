// DEMO reviews (placeholders until real ones are connected). Texts, names, dates and ratings are placeholders,
// generated deterministically. On the real site they are replaced with genuine reviews
// (from the clinic's own form and from ПроДокторов, Яндекс Карты, 2ГИС) with a link to the source.
import { type Doctor, doctors, deptById } from './data';
import { FEATURED_DOCTOR } from './featured';

export type ReviewSource = 'Сайт клиники' | 'ПроДокторов' | 'Яндекс Карты' | '2ГИС';
/** Text, a voice recording or a video. Demo audio and video have no files yet: the cards show what they will look like. */
export type ReviewKind = 'text' | 'audio' | 'video';
/** Demo video covers in public/reviews (generated pictures, not real patients). */
export type VideoCover = 'man' | 'woman' | 'senior';
export interface Review {
  id: string;
  doctorId: string | null;
  name: string;
  date: string; // ISO yyyy-mm-dd
  rating: 1 | 2 | 3 | 4 | 5;
  text: string;
  source: ReviewSource;
  visited: boolean; // "был на приёме" — confirmed by the booking system on the real site
  kind: ReviewKind;
  /** Length of the recording in seconds (audio and video). */
  duration: number | null;
  video: { title: string; cover: VideoCover } | null;
}

const hash = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const pick = <T>(arr: T[], n: number) => arr[n % arr.length];

const FEMALE = ['Анна К.', 'Ольга М.', 'Ирина П.', 'Елена Б.', 'Татьяна Н.', 'Наталья Г.', 'Мария Ж.', 'Светлана Т.', 'Юлия Ф.', 'Екатерина Ш.', 'Виктория Е.', 'Людмила А.', 'Ксения З.'];
const MALE = ['Сергей В.', 'Дмитрий С.', 'Андрей Л.', 'Алексей Р.', 'Михаил Д.', 'Павел О.', 'Игорь Х.'];
// Reviewer name agrees with the verb forms in the text (пришла / делал).
const nameFor = (text: string, n: number) => /(^|\s)(пришла|записалась|записывалась|боялась|сдала|делала|удаляла|чувствовала|ушла)\s/i.test(text) ? pick(FEMALE, n) : /(^|\s)(делал|ожидал)\s/i.test(text) ? pick(MALE, n) : pick(FEMALE.concat(MALE), n);

type Kind = 'dental' | 'kids' | 'diag' | 'beauty' | 'surgery' | 'general';
const TEXTS: Record<Kind, string[]> = {
  general: [
    'Пришла с давними жалобами, которые никто толком не объяснял. Врач внимательно выслушал, посмотрел все прошлые анализы и составил понятный план обследования. Через месяц стало заметно легче.',
    'Приём начался вовремя, без очереди. Всё объяснили простыми словами, на бумаге расписали назначения. Отдельное спасибо за то, что не назначили ничего лишнего.',
    'Хожу к этому врачу уже третий год. Спокойный, вдумчивый, всегда отвечает на вопросы. Рекомендую родственникам.',
    'Записалась онлайн на вечер после работы, очень удобно. Врач внимательный, осмотр подробный, результаты анализов прислали на почту на следующий день.',
    'Хороший специалист. Минус один звезда за то, что пришлось подождать минут пятнадцать, но сам приём понравился.',
  ],
  dental: [
    'Очень боялась стоматологов, но здесь всё прошло спокойно. Анестезия подействовала сразу, ничего не почувствовала. Врач всё время рассказывал, что делает.',
    'Делали коронку. Сначала показали на снимке, что и зачем, назвали точную цену. Итог совпал с тем, что озвучили. Сидит отлично.',
    'Лечение каналов в два визита, без боли. Аккуратная работа, после пломбы зуб не беспокоит уже полгода.',
    'Ставим брекеты сыну. Доктор умеет найти подход к подростку, сын ходит на приёмы без уговоров. Результат уже виден.',
    'Профессиональная чистка заняла час, зубы стали заметно светлее. Дали понятные рекомендации по уходу.',
  ],
  kids: [
    'Ребёнок обычно плачет у врачей, а тут даже не заметил осмотра. Доктор поиграл с ним, всё объяснил мне без спешки.',
    'Педиатр, которому доверяем с рождения дочки. Всегда на связи в мессенджере клиники, если что-то срочное.',
    'Приятно, что в отделении есть игровая зона и не надо долго ждать. Врач подробно рассказал про прививки и график.',
    'Пришли с непонятной сыпью, врач быстро разобрался и назначил лечение. Через три дня всё прошло.',
  ],
  diag: [
    'Делал МРТ поясницы. Записали на удобное время, всё прошло быстро. Заключение и диск выдали в тот же день.',
    'УЗИ сделали очень подробно, врач по ходу объяснял, что видит. Без лишних страхов, по делу.',
    'Анализы сдала утром, результаты пришли вечером того же дня. Удобно, что можно сразу показать врачу в этой же клинике.',
    'КТ лёгких прошла за десять минут, персонал вежливый. Заключение подробное, лечащий врач остался доволен качеством снимков.',
  ],
  beauty: [
    'Делала чистку и уход, кожа стала заметно ровнее. Врач честно сказал, какие процедуры мне не нужны.',
    'Удаляла родинку лазером, всё быстро и аккуратно. Следа почти не осталось.',
    'Нравится, что косметолог здесь врач, а не просто мастер. Сначала осмотр и разговор, потом процедуры.',
  ],
  surgery: [
    'Операция прошла хорошо, восстановление быстрее, чем ожидал. Доктор лично звонил на следующий день узнать самочувствие.',
    'Подробно объяснили ход операции и подготовку, дали список анализов. На всех этапах чувствовала поддержку.',
    'Удалили образование амбулаторно, в тот же день ушла домой. Гистологию прислали через неделю, всё хорошо.',
  ],
};
const CLINIC_TEXTS = [
  'Удобно, что в одной клинике и анализы, и МРТ, и врачи. Не пришлось ездить по городу.',
  'Администраторы на телефоне вежливые, быстро подобрали время к нужному специалисту.',
  'Чисто, спокойно, без очередей. Напоминание о приёме пришло за день, это очень удобно.',
  'Записывалась через сайт, выбрала врача по отзывам и не пожалела. Приём точно в назначенное время.',
];

const VIDEO_TITLES: Record<Kind, string> = {
  dental: 'Видео-отзыв после лечения зубов',
  kids: 'Видео-отзыв о лечении ребёнка',
  diag: 'Видео-отзыв после обследования',
  beauty: 'Видео-отзыв после процедур у косметолога',
  surgery: 'Видео-отзыв после операции',
  general: 'Видео-отзыв после лечения',
};

function kindOf(d: Doctor): Kind {
  const groups = d.departments.map((x) => deptById.get(x)?.group);
  const role = d.role.toLowerCase();
  if (groups.includes('stomatologiya') || /стомат|ортодонт/.test(role)) return 'dental';
  if (groups.includes('detyam') || /детск|педиатр/.test(role)) return 'kids';
  if (groups.includes('diagnostika') || /рентген|узи|ультразвук|функц/.test(role)) return 'diag';
  if (groups.includes('krasota') || /космет|дермат/.test(role)) return 'beauty';
  if (groups.includes('hirurgiya') || /хирург|онколог/.test(role)) return 'surgery';
  return 'general';
}

const SOURCES: ReviewSource[] = ['Сайт клиники', 'Сайт клиники', 'ПроДокторов', 'Яндекс Карты', '2ГИС'];
const END = Date.UTC(2026, 11, 9);
function dateFrom(n: number) { return new Date(END - (n % 540) * 86400000).toISOString().slice(0, 10); }
function ratingFrom(n: number, text: string): Review['rating'] {
  if (/Минус од/.test(text)) return 4;
  const r = n % 20;
  return r === 0 ? 3 : r < 4 ? 4 : 5;
}

function build(): Review[] {
  const out: Review[] = [];
  for (const d of doctors) {
    const h = hash(d.id);
    // Not every doctor has reviews: about two thirds of doctors with a photo or a page.
    const demo = d.id === FEATURED_DOCTOR; // the featured doctor always shows reviews
    if (!demo && (!(d.photo || d.hasPage) || h % 3 === 0)) continue;
    const count = demo ? 7 : 1 + (h % 9);
    const texts = TEXTS[kindOf(d)].concat(TEXTS.general.slice(0, 2));
    for (let i = 0; i < count; i++) {
      const k = hash(d.id + ':' + i);
      const text = pick(texts, k >>> 3);
      const audio = (k >>> 17) % 8 === 0;
      out.push({ id: `${d.id}-${i}`, doctorId: d.id, name: nameFor(text, k >>> 7), date: dateFrom(k >>> 11), rating: ratingFrom(k >>> 5, text), text, source: pick(SOURCES, k >>> 13), visited: (k >>> 2) % 4 !== 0, kind: audio ? 'audio' : 'text', duration: audio ? 20 + ((k >>> 19) % 95) : null, video: null });
    }
  }
  CLINIC_TEXTS.forEach((text, i) => {
    const k = hash('clinic:' + i);
    out.push({ id: `clinic-${i}`, doctorId: null, name: nameFor(text, k >>> 7), date: dateFrom(k >>> 11), rating: 5, text, source: pick(SOURCES, k >>> 13), visited: true, kind: 'text', duration: null, video: null });
  });
  out.sort((a, b) => b.date.localeCompare(a.date));
  // Demo video reviews: the newest five-star reviews of doctors with a photo, one per field, one per cover.
  const covers: VideoCover[] = ['man', 'woman', 'senior'];
  const used = new Set<Kind>();
  for (const r of out) {
    if (!covers.length) break;
    const d = r.doctorId ? doctors.find((x) => x.id === r.doctorId) : null;
    if (!d?.photo || r.rating !== 5 || r.kind !== 'text') continue;
    const kind = kindOf(d);
    if (used.has(kind)) continue;
    used.add(kind);
    Object.assign(r, { kind: 'video', duration: 40 + (hash(r.id) % 80), video: { title: VIDEO_TITLES[kind], cover: covers.shift()! } });
  }
  return out;
}

export const reviews = build();
const byDoctor = new Map<string, Review[]>();
for (const r of reviews) if (r.doctorId) (byDoctor.get(r.doctorId) ?? byDoctor.set(r.doctorId, []).get(r.doctorId)!).push(r);

export const reviewsFor = (id: string) => byDoctor.get(id) ?? [];
export function ratingFor(id: string): { avg: number; count: number } | null {
  const list = reviewsFor(id);
  if (!list.length) return null;
  return { avg: Math.round((list.reduce((s, r) => s + r.rating, 0) / list.length) * 10) / 10, count: list.length };
}
export const reviewsWord = (n: number) => { const m10 = n % 10, m100 = n % 100; return m10 === 1 && m100 !== 11 ? 'отзыв' : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? 'отзыва' : 'отзывов'; };
export const ratingText = (n: number) => n.toLocaleString('ru-RU', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
export const formatDate = (iso: string) => new Date(iso + 'T12:00:00').toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' }).replace(' г.', '');
