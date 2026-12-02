import { error } from '@sveltejs/kit';
import index from '#lib/data/pages-index.json';
import home from '#lib/data/home.json';
import { directions, directionGroups } from '#lib/data/site.js';
import { prefixHtml } from '#lib/url.js';

const files = import.meta.glob('#lib/data/pages/*.json', { import: 'default' });

/** Адреса страниц, которые собираются в статичный HTML */
export function entries() {
	return index.map((p) => ({ slug: p.slug }));
}

export async function load({ params }) {
	const key = Object.keys(files).find((k) => k.endsWith(`/${params.slug}.json`));
	if (!key) error(404, 'Страница ещё не перенесена в новый дизайн');
	const page = /** @type {any} */ (await files[key]());

	// Оглавление: id для заголовков h2
	const toc = [];
	let n = 0;
	const html = page.html.replace(/<h2([^>]*)>([\s\S]*?)<\/h2>/g, (_m, attrs, inner) => {
		const text = inner.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').trim();
		if (!text) return _m;
		const id = `section-${++n}`;
		toc.push({ id, text });
		return `<h2 id="${id}"${attrs.replace(/\sid="[^"]*"/, '')}>${inner}</h2>`;
	});

	const path = `/${params.slug}.html`;
	const dir = directions.find((d) => d.href === path);
	const group = dir ? directionGroups.find((g) => g.id === dir.group) : null;

	return {
		seo: { title: page.title, head: page.head },
		slug: params.slug,
		path,
		h1: page.h1,
		html: prefixHtml(html),
		toc,
		sidebar: page.sidebar,
		crumb: group ? { title: group.title, href: '/#directions' } : null,
		reviews: params.slug === 'reviews' ? home.reviews : null
	};
}
