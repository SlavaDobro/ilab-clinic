import { error } from '@sveltejs/kit';
import index from '#lib/data/pages-index.json';
import home from '#lib/data/home.json';
import allReviews from '#lib/data/reviews.json';
import { directions, directionGroups } from '#lib/data/site.js';
import { prefixHtml } from '#lib/url.js';
import { uniqDoctors } from '#lib/doctors.js';
import { doctorKey } from '#lib/reviews.js';

const files = import.meta.glob('#lib/data/pages/*.json', { import: 'default' });

/** Адреса страниц, которые собираются в статичный HTML */
export function entries() {
	return index.map((p) => ({ slug: p.slug }));
}

// Все врачи с главной (без повторов): фото, специальность, филиал, отделение
const allDoctors = [];
const doctorByHref = new Map();
for (const g of home.doctorGroups) {
	for (const d of g.doctors) {
		if (!d.href) continue;
		if (!doctorByHref.has(d.href)) {
			const rec = { ...d, groups: [g.id], groupTitle: g.title };
			doctorByHref.set(d.href, rec);
			allDoctors.push(rec);
		} else doctorByHref.get(d.href).groups.push(g.id);
	}
}

// Все врачи без повторов по ФИО — для каталога «во всех отделениях»
const everyDoctor = [];
const seenNames = new Set();
for (const g of home.doctorGroups) {
	for (const d of g.doctors) {
		if (seenNames.has(d.name)) continue;
		seenNames.add(d.name);
		everyDoctor.push({ name: d.name, role: d.role, address: d.address, href: d.href, photo: d.photo, groupTitle: g.title });
	}
}

// Какие врачи относятся к отделению — по специальности в карточке врача
const DEPT_ROLES = {
	'/poliklinicheskoe-otdelenie.html': /терапевт|невролог|эндокринолог|гастроэнтеролог|дерматолог|аллерголог|ревматолог|пульмонолог/i,
	'/tsentr-kardiologii.html': /кардиолог/i,
	'/woman.html': /гинеколог|репродуктолог|маммолог|акушер/i,
	'/urologiya.html': /уролог|андролог/i,
	'/lor-otdelenie.html': /оторинолар|лор/i,
	'/flebologicheskoe-otdelenie.html': /флеболог|сосудист/i,
	'/fizioterapiya.html': /физиотерап|реабилит/i,
	'/tsentr-sportivnoj-meditsiny.html': /спортив|реабилит|лфк/i,
	'/tsentr-reabilitatsii.html': /реабилит|лфк|физиотерап/i,
	'/imagekroha.html': /педиатр|детск/i,
	'/xirurgiya.html': /хирург/i,
	'/tsentr-nejrohirurgii.html': /нейрохирург/i,
	'/travmatologiya-i-ortopediya.html': /травматолог/i,
	'/tsentr-onkologii.html': /онколог|химиотерап/i,
	'/stomatologiya.html': /стоматолог|челюстно/i,
	'/ortodonticheskaya-klinika.html': /ортодонт/i,
	'/plasticheskaya-xirurgiya.html': /пластическ/i,
	'/kosmetologiya.html': /косметолог|дерматолог/i,
	'/diagnosticheskoe-otdelenie.html': /узи|рентген|функциональн|лучев|эндоскопист/i,
	'/magnitno-rezonansnaya-tomografiya.html': /рентген|лучев/i,
	'/kompyuternaya-tomografiya.html': /рентген|лучев/i
};

function doctorReviewsFor(path) {
	const list = allReviews.filter((r) => r.doctors.some((d) => d.href === path));
	return { count: list.length, items: list.slice(0, 4), key: doctorKey({ href: path }) };
}

function sectionOf(path, sidebar) {
	for (const s of sidebar) {
		if (s.href === path) return { parent: s, isParent: true };
		if (s.children.some((c) => c.href === path)) return { parent: s, isParent: false };
	}
	return null;
}

export async function load({ params }) {
	const key = Object.keys(files).find((k) => k.endsWith(`/${params.slug}.json`));
	if (!key) error(404, 'Страница ещё не перенесена в новый дизайн');
	const page = /** @type {any} */ (await files[key]());
	const path = `/${params.slug}.html`;

	// Оглавление: id для заголовков h2
	const toc = [];
	let n = 0;
	const html = page.html.replace(/<h2([^>]*)>([\s\S]*?)<\/h2>/g, (m, attrs, inner) => {
		const text = inner.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').trim();
		if (!text) return m;
		const id = `section-${++n}`;
		toc.push({ id, text });
		return `<h2 id="${id}"${attrs.replace(/\sid="[^"]*"/, '')}>${inner}</h2>`;
	});

	const section = sectionOf(path, page.sidebar || []);
	const deptPath = section ? section.parent.href : path;
	const dir = directions.find((d) => d.href === deptPath);
	const group = dir ? directionGroups.find((g) => g.id === dir.group) : null;

	const crumbs = [];
	if (page.type === 'doctor' || page.type === 'doctors-list') crumbs.push({ title: 'Врачи', href: '/specialisty-poliklinicheskogo-otdeleniya.html' });
	else if (page.type === 'post') crumbs.push({ title: 'Новости', href: '/novosti.html' });
	else if (page.type === 'prices') crumbs.push({ title: 'Цены', href: '/ceny.html' });
	else {
		if (group) crumbs.push({ title: group.title, href: '/#directions' });
		if (section && !section.isParent) crumbs.push({ title: section.parent.title, href: section.parent.href });
	}

	// Услуги раздела: на странице отделения — все подразделы, на подразделе — соседние
	const services = section ? section.parent.children.filter((c) => c.href !== path) : [];

	// Врачи отделения
	let deptDoctors = [];
	const re = DEPT_ROLES[deptPath];
	if (re && page.type !== 'doctor') deptDoctors = allDoctors.filter((d) => re.test(d.role)).slice(0, 8);

	// Профиль врача
	let profile = null;
	let related = [];
	if (page.type === 'doctor') {
		const known = doctorByHref.get(path);
		profile = {
			photo: page.doctor?.photo || known?.photo || null,
			role: page.doctor?.role || known?.role || '',
			address: known?.address || '',
			group: known?.groupTitle || ''
		};
		if (known) related = allDoctors.filter((d) => d.href !== path && d.groups.some((g) => known.groups.includes(g))).slice(0, 4);
	}

	const iconFor = (href) => directions.find((d) => d.href === href || href.startsWith(d.href.replace('.html', '')))?.icon || 'file';
	const cards = (page.cards || []).map((c) => ({ ...c, icon: iconFor(c.href) }));

	return {
		seo: { title: page.title, head: page.head },
		slug: params.slug,
		path,
		type: page.type || 'page',
		h1: page.h1,
		html: prefixHtml(html),
		long: (page.textLength || 0) > 2500,
		toc,
		sidebar: page.sidebar || [],
		crumbs,
		dept: dir ? { title: dir.title, icon: dir.icon, text: dir.text, href: dir.href, isParent: !section || section.isParent } : null,
		services,
		deptDoctors,
		profile,
		related,
		doctors: uniqDoctors(page.doctors || []),
		// для поиска по всем отделениям на страницах «Специалисты» (включая врачей без отдельной страницы)
		allDoctors: page.type === 'doctors-list' ? everyDoctor : [],
		tabs: page.tabs || [],
		cards,
		posts: page.posts || [],
		reviews: params.slug === 'reviews' ? allReviews : null,
		// отзывы, где упомянут этот врач (по фамилии и имени в тексте)
		doctorReviews: page.type === 'doctor' ? doctorReviewsFor(path) : null
	};
}
