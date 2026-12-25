// Working days from the doctor's own schedule lines («пн, ср.: с 8-00 до 14-00»), and DEMO times inside those hours.
// No imports: the doctor page and the catalogue run this in the browser, because «today» is the visitor's day, not the build's.

/** Index = weekday, 0 is Sunday; minutes from midnight, null on a day off. */
export type Week = ([number, number] | null)[];
/** state: free (has times), full (works, nothing left), off (day off by the schedule). */
export interface DemoDay { state: 'free' | 'full' | 'off'; hours: string; times: string[] }

const DOW = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
const LINE = /^((?:(?:пн|вт|ср|чт|пт|сб|вс)[\s.,:]*)+)(?:[сc]\s*)?(\d{1,2})[-:](\d{2})\s*до\s*(\d{1,2})[-:](\d{2})/i;

/** The old site sometimes keeps education under the schedule: such lines are not hours. */
export const isHours = (line: string) => LINE.test(line.trim());

/** null: the clinic gives no schedule for this doctor, so nothing may be called a day off. */
export function weekOf(schedule: string[]): Week | null {
  const week: Week = Array(7).fill(null);
  for (const line of schedule) {
    const m = line.trim().match(LINE);
    if (!m) continue;
    const hours: [number, number] = [+m[2] * 60 + +m[3], +m[4] * 60 + +m[5]];
    for (const d of m[1].toLowerCase().match(/пн|вт|ср|чт|пт|сб|вс/g)!) week[DOW.indexOf(d)] = hours;
  }
  return week.some(Boolean) ? week : null;
}

const MSK = 3 * 3_600_000;
const pad = (n: number) => String(n).padStart(2, '0');
/** Moscow calendar day as a number, and the Moscow clock. */
export const dayNumber = (now: number) => Math.floor((now + MSK) / 86_400_000);
export const clockOf = (now: number) => new Date(now + MSK).toISOString().slice(11, 16);
export const dayDate = (n: number) => new Date(n * 86_400_000);
export const dayId = (n: number) => dayDate(n).toISOString().slice(0, 10);

export const short = (t: number) => `${Math.floor(t / 60)}:${pad(t % 60)}`;
function hash(s: string) { let h = 7; for (const c of s) h = (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0; return (h ^ (h >>> 13)) >>> 0; }

/** DEMO ONLY: made-up free times of one day. The clinic's booking widget replaces them. */
export function demoDay(id: string, week: Week | null | undefined, n: number, now: number): DemoDay {
  const own = week?.[dayDate(n).getUTCDay()];
  if (week && !own) return { state: 'off', hours: '', times: [] };
  const [from, to] = own ?? [9 * 60, 19 * 60];
  const hours = own ? `${short(from)}–${short(to)}` : '';
  // A doctor with one or two days a week is never fully booked here, so two weeks always have a free time.
  const busy = (week ? week.filter(Boolean).length > 2 : true) && hash(`${id}${n}`) % 6 === 0;
  if (busy) return { state: 'full', hours, times: [] };
  const all: string[] = [];
  for (let t = from; t + 30 <= to; t += 30) all.push(`${pad(Math.floor(t / 60))}:${pad(t % 60)}`);
  let times = all.filter((t) => hash(`${id}${n}${t}`) % 5 < 2).slice(0, 8);
  if (!times.length) times = [all[hash(`${id}${n}`) % all.length]];
  if (n === dayNumber(now)) times = times.filter((t) => t > clockOf(now));
  return { state: times.length ? 'free' : 'full', hours, times };
}

// Names are written out, not taken from Intl: the WordPress copy of these pages runs this file as PHP, where there is no Intl.
const MON = ['янв', 'февр', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сент', 'окт', 'нояб', 'дек'];
const MONTH = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
export const weekdayShort = (n: number) => DOW[dayDate(n).getUTCDay()];
export const dateShort = (n: number) => `${dayDate(n).getUTCDate()} ${MON[dayDate(n).getUTCMonth()]}`;
export const dateLong = (n: number) => `${dayDate(n).getUTCDate()} ${MONTH[dayDate(n).getUTCMonth()]}`;
/** «Сегодня», «Завтра» or «Пн». */
export const dayName = (n: number, today: number) => n === today ? 'Сегодня' : n === today + 1 ? 'Завтра' : weekdayShort(n).replace(/^./, (c) => c.toUpperCase());

/** The nearest free day for a catalogue card, plus today, tomorrow and the day after for the date filter. */
export function nearest(id: string, week: Week | null | undefined, now: number) {
  const today = dayNumber(now);
  const near = [0, 1, 2].map((i) => demoDay(id, week, today + i, now).times);
  for (let i = 0; i < 14; i++) {
    const times = near[i] ?? demoDay(id, week, today + i, now).times;
    if (times.length) return { today, at: i, times, near };
  }
  return { today, at: 14, times: [] as string[], near };
}
