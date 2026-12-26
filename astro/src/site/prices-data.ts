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

export interface PriceItem { name: string; price: number | null; from: boolean; promo: boolean; text: string }
export interface PriceDept { id: string; name: string; sections: { title: string; items: PriceItem[] }[] }

/** The price lists by departments and sections. WordPress gets them as they are (pages/wp-prices.json.ts), the site as one string (priceCatalog). */
export function priceDepts(): PriceDept[] {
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

  return depts.map((d) => {
    // Merge sections that repeat across a department's lists; split on in-list headings like "РЕНТГЕНОЛОГИЯ".
    const sections = new Map<string, PriceItem[]>();
    const add = (title: string, item: PriceItem) => { if (!sections.has(title)) sections.set(title, []); sections.get(title)!.push(item); };
    if (d.id === LABS_ID) {
      for (const a of analyses) add('', { name: clean(a.name), price: a.price ?? null, from: false, promo: false, text: '' });
    } else {
      for (const pl of d.prices)
        for (const s of pl.sections) {
          let title = niceTitle(s.title);
          for (const it of s.items) {
            const upper = !/[а-яёa-z]/.test(it.name);
            if (upper && it.price === 0) { title = niceTitle(it.name); continue; }
            const name = upper ? niceTitle(it.name) : clean(it.name);
            add(title, { name, price: it.price ?? null, from: !!it.from, promo: !!it.promo, text: it.price == null && it.priceText ? clean(it.priceText) : '' });
          }
        }
    }
    const named = [...sections.keys()].some((k) => k);
    return { id: d.id, name: clinicDeptName(d.id), sections: [...sections].map(([title, items]) => ({ title: title || (named ? 'Основные услуги' : ''), items })) };
  });
}

/** The same lists packed for the island (wordpress/ilab-home/inc/prices.php, ilh_prices_raw, packs them the same way). */
export function priceCatalog() {
  const lines: string[] = [];
  for (const d of priceDepts()) {
    lines.push(`#${d.id}\t${d.name}`);
    for (const s of d.sections) {
      lines.push('§' + s.title);
      for (const it of s.items) lines.push([it.name, it.price ?? '', (it.from ? 1 : 0) | (it.promo ? 2 : 0), ...(it.text ? [it.text] : [])].join('\t'));
    }
  }
  return lines.join('\n');
}
