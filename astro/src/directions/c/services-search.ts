// Direction C, «Услуги и отделения»: rule-based search over service titles and department names.
// Light Russian stemming + a few synonyms (same idea as components/SmartSearch.svelte). No dependencies, runs in the browser.

export interface SvcRow { t: string; d: string }
export interface DeptRow { id: string; name: string; full: string; href: string }
export interface Hint { re: string; nom: string; dept: string }

export const norm = (s: string) => s.toLowerCase().replace(/ё/g, 'е');

// Endings of nouns, adjectives and the commonest verb forms ("удалить", "удаление" → "удал").
const stem = (t: string) =>
  t.length > 4 ? t.replace(/(ение|ения|ание|ания|ить|ать|ять|еть|ами|ями|ого|его|ому|ему|ой|ей|ом|ем|ам|ям|ах|ях|ов|ев|ых|их|ую|юю|ая|яя|ое|ее|ый|ий|а|я|ы|и|у|ю|е|о|ь)$/, '') : t;

// Word start → what to look for in titles.
const SYN: [string, string[]][] = [
  ['мрт', ['мрт', 'магнитно']],
  ['кт', ['кт', 'мскт', 'компьютерн']],
  ['мскт', ['мскт', 'кт', 'компьютерн']],
  ['узи', ['узи', 'ультразвук']],
  ['лор', ['лор', 'отоларинг', 'оторинолар']],
  ['зуб', ['зуб', 'стоматолог']],
  ['брекет', ['брекет', 'ортодонт']],
  ['ребен', ['детск', 'педиатр', 'кроха']],
  ['дет', ['детск', 'педиатр', 'кроха']],
  ['малыш', ['детск', 'педиатр', 'кроха']],
  ['сердц', ['кардио', 'сердц', 'экг', 'эхокардио']],
  ['анализ', ['анализ', 'лаборатор', 'обследован']],
  ['кров', ['кров', 'анализ', 'лаборатор']],
  ['варикоз', ['варикоз', 'флебо', 'вен']],
  ['вен', ['вен', 'флебо', 'варикоз']],
  ['спин', ['спин', 'позвоночн']],
  ['поясниц', ['позвоночн', 'поясничн']],
  ['колен', ['колен']],
  ['горл', ['горл', 'миндалин', 'отоларинг', 'оторинолар', 'лор']],
  ['нос', ['нос', 'пазух', 'отоларинг', 'оторинолар']],
  ['ух', ['ух', 'отоларинг', 'оторинолар', 'серн']],
  ['глаз', ['глаз', 'офтальм', 'орбит']],
  ['живот', ['живот', 'брюшн', 'гастро']],
  ['желуд', ['желуд', 'гастро', 'фгдс']],
  ['кишечн', ['кишечн', 'колоноскоп', 'гастро', 'прокто']],
  ['груд', ['груд', 'молочн', 'маммо']],
  ['кож', ['кож', 'дермат', 'родин', 'папиллом']],
  ['родин', ['родин', 'новообразован', 'дермат']],
  ['морщин', ['морщин', 'ботул', 'филлер', 'контурн', 'омолож']],
  ['волос', ['волос', 'эпиляц', 'трихо']],
  ['голов', ['голов', 'невролог']],
  ['беремен', ['беремен', 'ктг', 'гинеколог', 'узи']],
  ['женск', ['женск', 'гинеколог']],
  ['мужск', ['мужск', 'уролог', 'андролог']],
  ['прививк', ['вакцин', 'привив']],
  ['справк', ['справк', 'медкомисс', 'осмотр']],
];
// Short keys that may start any longer word ("детский", "зубные").
const LOOSE = new Set(['дет', 'зуб', 'кож', 'груд', 'нос', 'глаз']);
const STOP = new Set(['и', 'в', 'во', 'на', 'с', 'со', 'у', 'к', 'ко', 'по', 'для', 'от', 'до', 'мне', 'меня', 'нам', 'нас', 'мой', 'моя', 'мое', 'мои',
  'нужно', 'нужна', 'нужен', 'надо', 'хочу', 'хотим', 'сделать', 'пройти', 'где', 'как', 'можно', 'есть', 'ли', 'или', 'что', 'это', 'пожалуйста',
  'болит', 'болят', 'боль', 'боли', 'болью', 'болел', 'ноет', 'беспокоит', 'сильно', 'очень', 'врач', 'врача', 'врачу', 'прием', 'записаться', 'сдать']);

const alts = (tok: string) => {
  const hit = SYN.find(([k]) => tok.startsWith(k) && (k.length >= 4 || LOOSE.has(k) || tok.length <= k.length + 2));
  return hit ? hit[1] : [stem(tok)];
};

export function makeSearch(rows: SvcRow[], depts: DeptRow[], hints: Hint[]) {
  const deptHay = new Map(depts.map((d) => [d.id, ' ' + norm(d.name + ' ' + d.full).replace(/[^a-zа-я0-9]+/g, ' ')]));
  const prepared = rows.map((r) => ({ r, hay: ' ' + norm(r.t).replace(/[^a-zа-я0-9]+/g, ' '), dhay: deptHay.get(r.d) ?? '' }));
  const hintRes = hints.map((h) => ({ ...h, rx: new RegExp(h.re) }));

  function score(hay: string, dhay: string, a: string[]) {
    let best = 0;
    for (const x of a) {
      if (hay.includes(' ' + x)) best = Math.max(best, hay.startsWith(' ' + x) ? 6 : 4);
      else if (x.length > 3 && hay.includes(x)) best = Math.max(best, 2);
      else if (dhay.includes(' ' + x)) best = Math.max(best, 1);
    }
    return best;
  }

  return function search(raw: string) {
    const q = norm(raw).trim();
    const words = q.split(/[^a-zа-я0-9]+/).filter(Boolean);
    const toks = words.filter((w) => !STOP.has(w) && (w.length > 1 || /\d/.test(w))).map(alts);
    const hint = q.length >= 3 ? hintRes.find((h) => h.rx.test(' ' + q + ' ')) ?? null : null;
    let exact = true;
    let hits: { r: SvcRow; s: number }[] = [];
    if (toks.length) {
      for (const p of prepared) {
        let s = 0, ok = true;
        for (const a of toks) { const b = score(p.hay, p.dhay, a); if (!b) { ok = false; break; } s += b; }
        if (ok) hits.push({ r: p.r, s: s * 10 - Math.min(p.hay.length, 90) / 15 });
      }
      // One word ("кт") that is found in service titles: don't list a whole department just because its name has the word.
      if (toks.length === 1 && hits.some((h) => h.s >= 12)) hits = hits.filter((h) => h.s >= 12);
      if (!hits.length && toks.length > 1) {
        // Nothing matches every word: show what matches most of them.
        exact = false;
        for (const p of prepared) {
          let s = 0, n = 0;
          for (const a of toks) { const b = score(p.hay, p.dhay, a); if (b > 1) { s += b; n++; } }
          if (n) hits.push({ r: p.r, s: n * 100 + s * 10 - Math.min(p.hay.length, 90) / 15 });
        }
        const top = Math.max(0, ...hits.map((h) => Math.floor(h.s / 100)));
        hits = hits.filter((h) => Math.floor(h.s / 100) === top);
      }
    }
    hits.sort((a, b) => b.s - a.s);
    // Group by department, best department first.
    const groups = new Map<string, { dept: string; best: number; list: string[] }>();
    for (const h of hits) {
      const g = groups.get(h.r.d) ?? { dept: h.r.d, best: h.s, list: [] };
      if (!g.list.includes(h.r.t)) g.list.push(h.r.t);
      groups.set(h.r.d, g);
    }
    const total = [...groups.values()].reduce((s, g) => s + g.list.length, 0);
    return { total, exact, hint, groups: [...groups.values()].sort((a, b) => b.best - a.best) };
  };
}
