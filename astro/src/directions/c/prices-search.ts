// Direction C, «Цены» and «Анализы»: a small rule-based search over price-list names with light Russian stemming.
// Same idea as components/SmartSearch.svelte: "колена" finds "коленного", "приём" finds "консультация".

export const norm = (s: string) => s.toLowerCase().replace(/ё/g, 'е');

// Longest endings first; a stem keeps at least 3 letters ("зубов" → "зуб"). "Приём" is handled by SYN before stemming.
const SUFFIXES = ['иями', 'ить', 'ать', 'ять', 'еть', 'уть', 'ями', 'ами', 'ого', 'его', 'ому', 'ему', 'ыми', 'ими', 'ией', 'ой', 'ей', 'ий', 'ый', 'ом', 'ем', 'ам', 'ям', 'ах', 'ях', 'ов', 'ев', 'ых', 'их', 'ую', 'юю', 'ая', 'яя', 'ое', 'ее', 'ия', 'ие', 'ии', 'ью', 'а', 'я', 'ы', 'и', 'у', 'ю', 'е', 'о', 'ь', 'й'];
export function stem(t: string) {
  if (t.length < 4) return t;
  for (const s of SUFFIXES) if (t.endsWith(s) && t.length - s.length >= 3) return t.slice(0, -s.length);
  return t;
}

// Words that carry no meaning for the search: "сколько стоит МРТ колена" → "мрт колена".
const STOP = new Set(
  'в во на и или для по с со у к о об а мне меня нам хочу хотел хотела нужно нужен нужна нужны надо сколько стоит стоят стоимость цена цену цены почем прайс рублей руб где можно сделать пройти вас есть какая какой какие'.split(' '),
);

// Everyday words → words used in the clinic's price lists. Keys are raw words or stems.
const SYN: Record<string, string[]> = {
  мрт: ['мрт', 'магнитно резонанс', 'магнито резонанс'],
  кт: ['кт', 'мскт', 'компьютерн'],
  мскт: ['мскт', 'компьютерн'],
  узи: ['узи', 'ультразвук', 'узд'],
  экг: ['экг', 'электрокардиограм'],
  оак: ['общеклиническ'],
  лор: ['лор', 'оториноларинголог', 'оларинголог'],
  окулист: ['офтальмолог'],
  прием: ['прием', 'консультац'],
  консультац: ['консультац', 'прием'],
  профгигиен: ['гигиен'],
  чистк: ['чистк', 'гигиен'],
  сахар: ['глюкоз'],
  щитовидк: ['щитовидн', 'тиреоглобулин', 'тироксин', 'трийодтиронин'],
  холтер: ['холтер'],
  рентген: ['рентген'],
  зубн: ['зуб', 'стоматолог'],
  витамин: ['витамин'],
  д: ['d', 'д'],
};

export type Token = string[];

/** Query → list of tokens, each a list of alternatives (all tokens must match). */
export function tokenize(q: string, extraStop: string[] = []): Token[] {
  const stop = extraStop.length ? new Set([...STOP, ...extraStop]) : STOP;
  return norm(q)
    .split(/[^a-z0-9а-я]+/)
    .filter((t) => t && !stop.has(t))
    .map((t) => {
      const st = stem(t);
      return SYN[t] ?? SYN[st] ?? [st];
    });
}

export interface Prepared { title: string; sub: string }
export const prepare = (title: string, sub = ''): Prepared => ({
  title: ' ' + norm(title).replace(/[^a-z0-9а-я]+/g, ' ').trim() + ' ',
  sub: ' ' + norm(sub).replace(/[^a-z0-9а-я]+/g, ' ').trim() + ' ',
});

/** 0 = no match. Word start in the name scores most, then the section / department, then any substring. */
export function score(row: Prepared, tokens: Token[]) {
  let total = 0;
  for (const alts of tokens) {
    let best = 0;
    for (const a of alts) {
      if (row.title.startsWith(' ' + a)) best = Math.max(best, 6);
      else if (row.title.includes(' ' + a)) best = Math.max(best, 4);
      else if (row.sub.includes(' ' + a)) best = Math.max(best, 2);
      else if (a.length >= 4 && row.title.includes(a)) best = Math.max(best, 1);
    }
    if (!best) return 0;
    total += best;
  }
  return total;
}

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Regex that marks whole words starting with any of the alternatives. */
export function markRe(tokens: Token[]): RegExp | null {
  const alts = [...new Set(tokens.flat())].filter((a) => a.length >= 2);
  if (!alts.length) return null;
  const src = alts.map((a) => esc(a).replace(/е/g, '[её]').replace(/ /g, '[\s-]+')).join('|');
  return new RegExp(`(^|[^а-яёa-z0-9])((?:${src})[а-яёa-z0-9]*)`, 'gi');
}
export function marks(text: string, re: RegExp | null): { t: string; m: boolean }[] {
  if (!re) return [{ t: text, m: false }];
  const out: { t: string; m: boolean }[] = [];
  let last = 0;
  re.lastIndex = 0;
  for (const m of text.matchAll(re)) {
    const start = m.index! + m[1].length;
    if (start > last) out.push({ t: text.slice(last, start), m: false });
    out.push({ t: m[2], m: true });
    last = start + m[2].length;
  }
  if (last < text.length) out.push({ t: text.slice(last), m: false });
  return out;
}

export const rub = (n: number) => new Intl.NumberFormat('ru-RU').format(n) + ' ₽';
export const plural = (n: number, one: string, few: string, many: string) => {
  const m10 = n % 10, m100 = n % 100;
  return m10 === 1 && m100 !== 11 ? one : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? few : many;
};
