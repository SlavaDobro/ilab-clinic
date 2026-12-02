// Отзывы пациентов: даты, ключ врача для фильтра, ссылки на врачей в тексте отзыва

const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];

/** '2025-12-01' → '1 декабря 2025' */
export function formatDate(iso) {
	const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
	if (!m) return iso || '';
	return `${+m[3]} ${MONTHS[+m[2] - 1]} ${m[1]}`;
}

/** Ключ врача для адреса вида /reviews.html?vrach=… */
export function doctorKey(d) {
	return d.href ? d.href.replace(/^\//, '').replace(/\.html$/, '') : d.name;
}

/** Склонение: «отзыв», «отзыва», «отзывов» */
export function plural(n, one, few, many) {
	const a = n % 10;
	const b = n % 100;
	if (a === 1 && b !== 11) return one;
	if (a >= 2 && a <= 4 && (b < 12 || b > 14)) return few;
	return many;
}

// основа фамилии без падежного окончания: «Филимонов» → «Филимон», чтобы найти «Филимонову»
function stems(name) {
	const parts = name.replace(/[()]/g, ' ').split(/\s+/).filter(Boolean);
	const surnames = [parts[0]];
	const inBrackets = /\(([^)]+)\)/.exec(name);
	if (inBrackets) surnames.push(inBrackets[1].trim());
	return surnames.map((s) => s.slice(0, Math.max(4, s.length - 2)));
}

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Разбивает абзац на куски; фамилии упомянутых врачей становятся ссылками.
 * @returns {{ t: string, d?: { name: string, href: string | null } }[]}
 */
export function linkDoctors(text, doctors = []) {
	if (!doctors.length) return [{ t: text }];
	const rules = doctors.flatMap((d) => stems(d.name).map((s) => ({ s, d })));
	const re = new RegExp('(?<![А-Яа-яЁё])(' + rules.map((r) => esc(r.s) + '[а-яё]*').join('|') + ')', 'g');
	const out = [];
	let last = 0;
	for (const m of text.matchAll(re)) {
		// отчество («Сергеевне») не трогаем
		if (/(вич|вн)[а-яё]*$/.test(m[0])) continue;
		const rule = rules.find((r) => m[0].startsWith(r.s));
		if (m.index > last) out.push({ t: text.slice(last, m.index) });
		out.push({ t: m[0], d: rule.d });
		last = m.index + m[0].length;
	}
	if (last < text.length) out.push({ t: text.slice(last) });
	return out;
}
