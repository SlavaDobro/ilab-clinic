import { directions, directionGroups, AZ_HREF } from '#lib/data/site.js';

// Новый указатель: все страницы услуг и заболеваний из разделов отделений.
// Собирается из перенесённых страниц при сборке — новые страницы попадут сюда сами.
const pages = import.meta.glob('#lib/data/pages/*.json', { import: 'default', eager: true });

const DEFAULT_COLOR = '#2f8fd0';

function colorOf(deptHref) {
	const dir = directions.find((d) => d.href === deptHref);
	return directionGroups.find((g) => g.id === dir?.group)?.color || DEFAULT_COLOR;
}

// «Cтельки» на старом сайте набраны с латинской C — для буквы указателя считаем её русской
const LATIN_LOOKALIKE = { A: 'А', B: 'В', C: 'С', E: 'Е', H: 'Н', K: 'К', M: 'М', O: 'О', P: 'Р', T: 'Т', X: 'Х' };
function letterOf(title) {
	const ch = title.trim()[0].toUpperCase();
	const next = title.trim()[1] || '';
	if (LATIN_LOOKALIKE[ch] && /[а-яё]/i.test(next)) return LATIN_LOOKALIKE[ch];
	if (/[А-ЯЁ]/.test(ch)) return ch === 'Ё' ? 'Е' : ch;
	return '#';
}

export function load() {
	const items = [];
	const depts = new Map();
	for (const p of Object.values(pages)) {
		if (p.type !== 'page') continue;
		for (const s of p.sidebar || []) {
			if (!s.children.some((c) => c.href === p.path)) continue;
			if (!depts.has(s.href)) depts.set(s.href, { href: s.href, title: s.title, color: colorOf(s.href), n: 0 });
			depts.get(s.href).n++;
			items.push({
				title: p.h1.trim(),
				href: p.path,
				dept: s.href,
				letter: letterOf(p.h1),
				// описание страницы помогает найти услугу по жалобе («болит колено»)
				q: (p.description || '').slice(0, 220)
			});
			break;
		}
	}
	items.sort((a, b) => a.title.localeCompare(b.title, 'ru'));

	return {
		seo: {
			title: 'Услуги и заболевания от А до Я — медицинский центр ИмиджЛаб',
			head:
				'<meta name="description" content="Все услуги, исследования и заболевания, которые лечат в медицинском центре ИмиджЛаб в Нижнем Новгороде, — в одном указателе от А до Я с поиском." />' +
				`<link rel="canonical" href="https://ilab-clinic.ru${AZ_HREF}" />`
		},
		items,
		depts: [...depts.values()].sort((a, b) => b.n - a.n)
	};
}
