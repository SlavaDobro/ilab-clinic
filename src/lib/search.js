// Поисковый индекс: разделы, МРТ/КТ, страницы и врачи. Загружается лениво при первом фокусе.
import home from '#lib/data/home.json';
import pages from '#lib/data/pages-index.json';
import { directions, scans } from '#lib/data/site.js';

const norm = (s) =>
	(s || '')
		.toLowerCase()
		.replace(/ё/g, 'е')
		.replace(/[«»"()—–-]/g, ' ')
		.replace(/\s+/g, ' ')
		.trim();

function build() {
	const items = [];
	const seen = new Set();
	const add = (it) => {
		const key = it.type + it.href + it.title;
		if (seen.has(key)) return;
		seen.add(key);
		it._t = norm(it.title);
		it._h = norm(`${it.title} ${it.sub || ''} ${it.keys || ''}`);
		items.push(it);
	};

	for (const d of directions) add({ type: 'Направление', title: d.title, sub: d.text, href: d.href, icon: d.icon });
	for (const s of scans.mrt) add({ type: 'МРТ', title: s.title + (s.sub ? ` (${s.sub})` : ''), sub: `${s.price} ₽ · ${s.time}`, href: '/magnitno-rezonansnaya-tomografiya.html', icon: 'layers', keys: 'мрт томография ' + s.text });
	for (const s of scans.kt) add({ type: 'КТ', title: s.title + (s.sub ? ` (${s.sub})` : ''), sub: `${s.price} ₽ · ${s.time}`, href: '/kompyuternaya-tomografiya.html', icon: 'scanline', keys: 'кт томография ' + s.text });
	for (const p of pages) add({ type: 'Страница', title: p.h1 || p.title, sub: '', href: p.path, icon: 'file' });
	for (const g of home.doctorGroups) {
		for (const d of g.doctors) {
			if (seen.has('doc' + d.name)) continue;
			seen.add('doc' + d.name);
			add({ type: 'Врач', title: d.name, sub: d.role, href: d.href || '/specialisty-poliklinicheskogo-otdeleniya.html', photo: d.photo, keys: g.title + ' ' + d.address });
		}
	}
	return items;
}

let index;

/** @param {string} q */
export function search(q, limit = 8) {
	index ??= build();
	const words = norm(q).split(' ').filter(Boolean);
	if (!words.length) return [];
	const scored = [];
	for (const it of index) {
		if (!words.every((w) => it._h.includes(w))) continue;
		let score = 0;
		if (it._t.startsWith(words[0])) score += 6;
		if (words.every((w) => it._t.includes(w))) score += 4;
		if (it.type === 'Направление') score += 3;
		if (it.type === 'МРТ' || it.type === 'КТ') score += 2;
		if (it.type === 'Страница') score -= 1;
		scored.push([score, it]);
	}
	return scored
		.sort((a, b) => b[0] - a[0])
		.slice(0, limit)
		.map((x) => x[1]);
}
