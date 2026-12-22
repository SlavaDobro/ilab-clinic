// Reviews published on the clinic's own site (ilab-clinic.ru/reviews.html, 21 pages) → src/data/reviews.json.
// Usage: node scripts/reviews-import.mjs <reviews.json: [{id,name,rating,date:"Дек 1, 2025",text}]>
// A review belongs to a doctor only when the text has the surname AND the given name, the patronymic or the initials.
// Full surnames of patients are cut to an initial; phones and e-mails are dropped.
import fs from 'node:fs';
const D = JSON.parse(fs.readFileSync('src/data/doctors.json', 'utf8'));
const R = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const e = (s) => s.replace(/ё/g, 'е').replace(/Ё/g, 'Е');
const stem = (s) => e(s).replace(/(ый|ий|ой|ая|яя|а|я|о|ь|й)$/, '');
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const MON = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
const iso = (s) => { const [, m, d, y] = s.match(/^(\S+)\s+(\d+),\s*(\d{4})/); const i = MON.findIndex((x) => m.toLowerCase().startsWith(x)); if (i < 0) throw new Error(s); return `${y}-${String(i + 1).padStart(2, '0')}-${d.padStart(2, '0')}`; };
const docs = D.map((d) => { const alt = d.name.match(/\((.*?)\)/)?.[1]; const [s, g, p] = d.name.replace(/\(.*?\)/g, ' ').trim().split(/\s+/); return { id: d.id, name: d.name, s: [s, alt].filter(Boolean).map(stem).filter((x) => x.length > 2), g, p }; });
function doctorsIn(text) {
  const t = e(text);
  return docs.filter(({ s, g, p }) => s.some((x) => {
    const sur = `${esc(x[0].toUpperCase() + x.slice(1))}[а-я]{0,4}`;
    const giv = `${esc(stem(g))}[а-я]{0,3}`, pat = p ? `${esc(stem(p))}[а-я]{0,3}` : giv;
    const ini = `${e(g)[0]}\\.?\\s?${p ? e(p)[0] : ''}\\.?`;
    const end = '(?![а-я])', beg = '(?<![А-Яа-я])';
    return new RegExp(`${beg}${sur}${end}\\s+(${giv}${end}|${pat}${end}|${ini}(?![а-яА-Я]))`).test(t) || new RegExp(`${beg}(${giv}|${pat}|${ini})\\s*${sur}${end}`).test(t);
  })).map((d) => d.id);
}
// The signature may be «Имя», «Имя Фамилия» or «Фамилия Имя»: only the given name is kept whole, a surname becomes an initial.
const SURNAME = /(?:ов|ев|ёв|ин|ын|ский|цкий|ова|ева|ёва|ина|ына|ская|цкая|ко|ук|юк|аш|ян)$/i;
const GIVEN = /^(?:Марина|Ирина|Альбина|Полина|Алина|Арина|Карина|Кристина|Екатерина|Валентина|Антонина|Галина|Нина|Инна|Зина|Регина|Ангелина|Константин|Валентин|Вероника|Лев|Эльвина|Севастьян|Ян)$/i;
const surname = (w) => SURNAME.test(w) && !GIVEN.test(w);
const cap = (w) => w[0].toUpperCase() + w.slice(1);
const person = (n) => {
  const w = n.trim().split(/\s+/).filter((x) => /[а-яёa-z]/i.test(x));
  if (!w.length || /^anonymous$/i.test(w[0])) return 'Пациент';
  const i = (x) => `${x[0].toUpperCase()}.`;
  if (surname(w[0])) return w[1] ? `${i(w[1])} ${i(w[0])}` : i(w[0]);
  return w[1] ? `${cap(w[0])} ${i(w[1])}` : cap(w[0]);
};
const out = R.map((r) => ({
  id: r.id, name: person(r.name), date: iso(r.date), rating: r.rating,
  text: r.text.replace(/\S+@\S+\.\S+/g, '').replace(/(\+7|8)[\s(-]*\d{3}[\s)-]*\d{3}[\s-]*\d{2}[\s-]*\d{2}/g, '').replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim(),
  doctorIds: doctorsIn(r.text),
})).sort((a, b) => b.date.localeCompare(a.date));
fs.writeFileSync('src/data/reviews.json', JSON.stringify(out, null, 1) + '\n');
const by = {}; for (const r of out) for (const d of r.doctorIds) (by[d] ??= []).push(r.rating);
console.log(out.length, 'reviews, avg', (out.reduce((s, r) => s + r.rating, 0) / out.length).toFixed(2), '; with a doctor', out.filter((r) => r.doctorIds.length).length, '; doctors', Object.keys(by).length);
console.log(Object.entries(by).sort((a, b) => b[1].length - a[1].length).map(([k, v]) => `${k} ${v.length}/${(v.reduce((a, b) => a + b) / v.length).toFixed(1)}`).join('; '));
