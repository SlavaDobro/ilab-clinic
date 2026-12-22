// «Цены»: all price lists of the clinic packed into one compact string for the island.
// Format, one record per line: "#id\tname" starts a department, "§title" a section, "name\tprice\tflags[\tpriceText]" an item.
// flags: 1 = «от», 2 = акция. Price is empty when the list gives only text.
import { departments, analyses } from '../lib/data';
import { CLINIC_DEPTS, OTHER_DEPTS, clinicDeptName } from './services-data';

const KEEP = new Set(['ФГДС', 'ЭФГДС', 'ФВД', 'СКТ', 'АД', 'УЗИ', 'МРТ', 'КТ', 'МСКТ', 'ЭКГ', 'ЛОР', 'ЧЛХ', 'АРТ', 'ЭКО', 'ИКСИ', 'ВРТ']);
/** "ОПЕРАЦИИ на ОРГАНАХ МОШОНКИ" → "Операции на органах мошонки"; brand names in Latin stay as they are. */
export function niceTitle(t: string) {
  const s = t.replace(/КОМПЬТЕРН/g, 'КОМПЬЮТЕРН').replace(/\s+/g, ' ').trim()
    .replace(/[А-ЯЁ]{2,}/g, (w) => (KEEP.has(w) ? w : w.toLowerCase()));
  return s.replace(/(^|\(\s*)([а-яё])/g, (_, a: string, b: string) => a + b.toUpperCase());
}
const clean = (s: string) => s.replace(/\s+/g, ' ').trim();

export const LABS_ID = 'laboratornye-issledovaniya';

export function priceCatalog() {
  // Every direction of the client's list in its order, also those without a price list yet (their row says to call),
  // then the other departments that do have prices (analyses, physiotherapy).
  const order = new Map([...CLINIC_DEPTS, ...OTHER_DEPTS].map((d, i) => [d.id, i]));
  const listed = new Set(CLINIC_DEPTS.map((d) => d.id));
  const depts = departments
    .filter((d) => order.has(d.id))
    .filter((d) => listed.has(d.id) || d.id === LABS_ID || d.prices.some((pl) => pl.sections.some((s) => s.items.length)))
    .map((d, i) => ({ d, i }))
    .sort((a, b) => (order.get(a.d.id) ?? 99) - (order.get(b.d.id) ?? 99) || a.i - b.i)
    .map(({ d }) => d);

  const lines: string[] = [];
  const summary: { id: string; name: string; count: number }[] = [];
  for (const d of depts) {
    // Merge sections that repeat across a department's lists; split on in-list headings like "РЕНТГЕНОЛОГИЯ".
    const sections = new Map<string, string[]>();
    const add = (title: string, line: string) => { if (!sections.has(title)) sections.set(title, []); sections.get(title)!.push(line); };
    if (d.id === LABS_ID) {
      for (const a of analyses) add('', [clean(a.name), a.price ?? '', 0].join('\t'));
    } else {
      for (const pl of d.prices)
        for (const s of pl.sections) {
          let title = niceTitle(s.title);
          for (const it of s.items) {
            const upper = !/[а-яёa-z]/.test(it.name);
            if (upper && it.price === 0) { title = niceTitle(it.name); continue; }
            const name = upper ? niceTitle(it.name) : clean(it.name);
            const flags = (it.from ? 1 : 0) | (it.promo ? 2 : 0);
            const fields = [name, it.price ?? '', flags];
            if (it.price == null && it.priceText) fields.push(clean(it.priceText));
            add(title, fields.join('\t'));
          }
        }
    }
    const count = [...sections.values()].reduce((n, l) => n + l.length, 0);
    if (!count) { lines.push(`#${d.id}\t${clinicDeptName(d.id)}`); continue; }
    summary.push({ id: d.id, name: clinicDeptName(d.id), count });
    lines.push(`#${d.id}\t${clinicDeptName(d.id)}`);
    const named = [...sections.keys()].some((k) => k);
    for (const [title, items] of sections) {
      lines.push('§' + (title || (named ? 'Основные услуги' : '')));
      lines.push(...items);
    }
  }
  return { raw: lines.join('\n'), depts: summary, total: summary.reduce((n, d) => n + d.count, 0) };
}
