// Direction C, page c-scan: price tables for MRI / CT / X-ray / ultrasound from the diagnostics price lists (read-only shaping).
import { deptById, doctors, type PriceItem } from '../../lib/data';
import { shortPriceName } from '../../lib/featured';
import type { CDoc } from './data';

export interface ScanRow { name: string; price: number }
export interface ScanGroup { id: string; title: string; keys: string; items: ScanRow[] }

const DEPT = 'diagnosticheskoe-otdelenie';
const lists = () => deptById.get(DEPT)?.prices ?? [];
const sections = (re: RegExp) => lists().flatMap((pl) => pl.sections.filter((s) => re.test(s.title)));

/** Readable name: short modality prefix, typo fixes from the old price list. */
const clean = (n: string) =>
  shortPriceName(n)
    .replace(/^Ультразвуковое исследование( УЗИ)?/i, 'УЗИ')
    .replace(/\bчсть\b/g, 'часть')
    .replace(/\)\(/g, ') (')
    .replace(/\s+/g, ' ')
    .trim();

/** Dedupe key: МСКТ / СКТ / КТ and «Компьютерная томография» are the same study in the two CT lists. */
const key = (n: string) =>
  n.toLowerCase().replace(/ё/g, 'е')
    .replace(/^компьютерн\S* томограф\S*/, 'кт').replace(/^(мскт|скт)/, 'кт').replace(/кт-ангиограф/, 'кт ангиограф')
    .replace(/[^а-яa-z0-9]+/g, '');

function rows(items: PriceItem[]): ScanRow[] {
  const seen = new Set<string>();
  const out: ScanRow[] = [];
  for (const i of items) {
    if (!i.price || i.price <= 0) continue;
    const k = key(i.name);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push({ name: clean(i.name), price: i.price });
  }
  return out;
}

/** The «УЗИ» section of the old list also holds an X-ray block after a «РЕНТГЕНОЛОГИЯ» divider row (price 0). */
function splitUzi() {
  const items = sections(/^УЗИ$/i).flatMap((s) => s.items);
  const cut = items.findIndex((i) => /^рентген/i.test(i.name.trim()) && !i.price);
  return cut < 0 ? { uzi: items, xray: [] } : { uzi: items.slice(0, cut), xray: items.slice(cut + 1) };
}

export function scanTables() {
  // The dedicated CT list is fuller and uses plain «КТ» names, so it goes first; the other list only adds what is missing.
  const ctLists = lists().toSorted((a, b) => Number(/компьютерн/i.test(b.title)) - Number(/компьютерн/i.test(a.title)));
  const ct = rows(ctLists.flatMap((pl) => pl.sections.filter((s) => /КОМП/i.test(s.title)).flatMap((s) => s.items)));
  const mri = rows(sections(/МАГНИТ/i).flatMap((s) => s.items));
  const xray = rows(splitUzi().xray);
  return { mri, ct, xray };
}

const UZI_GROUPS: { id: string; title: string; keys: string; re: RegExp }[] = [
  { id: 'organs', title: 'Органы', keys: 'живот брюшная полость печень почки молочные железы малый таз мошонка', re: /^(?!.*сканирование).*(брюшной|печени|почек|молочных|мошонки|малого таза)/i },
  { id: 'heart', title: 'Сердце', keys: 'сердце эхокг эхо кардио', re: /Эхокардиограф/i },
  { id: 'vessels', title: 'Сосуды', keys: 'сосуды вены артерии аорта дуплекс триплекс доплер допплер', re: /сканирование/i },
  { id: 'pregnancy', title: 'Беременность', keys: 'беременность плод скрининг', re: /плода/i },
  { id: 'joints', title: 'Суставы и нервы', keys: 'сустав нерв', re: /сустав|нерв/i },
];

export function uziGroups(): ScanGroup[] {
  const all = rows(splitUzi().uzi);
  const used = new Set<ScanRow>();
  const groups = UZI_GROUPS.map((g) => {
    const items = all.filter((r) => !used.has(r) && g.re.test(r.name));
    items.forEach((r) => used.add(r));
    return { id: g.id, title: g.title, keys: g.keys, items };
  });
  const rest = all.filter((r) => !used.has(r));
  if (rest.length) groups.push({ id: 'other', title: 'Другое', keys: '', items: rest });
  return groups.filter((g) => g.items.length);
}

/** Up to n diagnostics doctors with photos, radiologists and ultrasound doctors in turn. */
export function scanDoctors(all: CDoc[], n = 4): CDoc[] {
  const ids = new Set(doctors.filter((d) => d.departments.includes(DEPT)).map((d) => d.id));
  const pool = all.filter((d) => ids.has(d.id) && d.photo);
  const ray = pool.filter((d) => /рентген/i.test(d.role));
  const us = pool.filter((d) => !/рентген/i.test(d.role) && /УЗИ|УЗД|УЗ |ультразвук/i.test(d.role));
  const out: CDoc[] = [];
  for (let i = 0; out.length < n && (i < ray.length || i < us.length); i++) {
    if (ray[i]) out.push(ray[i]);
    if (us[i] && out.length < n) out.push(us[i]);
  }
  return out;
}

export const minPrice = (r: ScanRow[]) => (r.length ? Math.min(...r.map((x) => x.price)) : null);
