// Онлайн-запись через виджет Инфоклиники (WrEmbedded).
// Документация: https://sdk-demo.infoclinica.ru/ — new WrEmbedded({ modal | container, path, wr2 }).
// Своих форм записи на сайте нет: виджет сам берёт расписание клиники и записывает в него.
import booking from '#lib/data/booking.json';
import { branches } from '#lib/data/site.js';

export const SDK_URL = 'https://ilab.infoclinica.ru/assets/javascripts/embedded/embedded.build.min.js';
export const LK_URL = 'https://lk.ilab-clinic.ru/';
export const GENERAL_URL = 'https://lk.ilab-clinic.ru/reservation?step=doc&initial=doc';

const byslug = new Map(booking.doctors.map((d) => [d.slug, d]));

/** Приводит то, что вставили в админке, к виду schedule?departments=...&doctors=... */
export function toPath(raw) {
	if (!raw) return '';
	let s = String(raw).trim();
	const fromCode = s.match(/path\s*:\s*['"`]?([^'"`,\n}]+)/);
	if (fromCode) s = fromCode[1].trim();
	s = s.replace(/^https?:\/\/[^/]+\//, '').replace(/^\//, '');
	return /^[a-z][\w-]*\?/i.test(s) ? s : '';
}

/** Клиники врача с готовыми путями виджета. slug — адрес страницы врача без .html */
export function doctorClinics(slugOrHref) {
	const slug = (slugOrHref || '').replace(/^\//, '').replace(/\.html$/, '');
	const d = byslug.get(slug);
	if (!d) return [];
	return d.clinics.map((c) => {
		const b = branches.find((x) => x.id === c.clinic);
		return { id: c.clinic, address: b?.address || c.clinic, phone: b?.phone, phoneLabel: b?.phoneLabel, path: toPath(c.widget) };
	});
}

let sdk;
/** Подгружает скрипт виджета один раз; true — WrEmbedded доступен */
export function loadSdk() {
	if (typeof window === 'undefined') return Promise.resolve(false);
	if (window.WrEmbedded) return Promise.resolve(true);
	sdk ??= new Promise((res) => {
		const s = document.createElement('script');
		s.src = SDK_URL;
		s.async = true;
		s.onload = () => res(!!window.WrEmbedded);
		s.onerror = () => res(false);
		document.head.appendChild(s);
	});
	return sdk;
}

/**
 * Встраивает виджет в контейнер. Возвращает true, если виджет открылся (пришло событие init).
 * Если за timeout событие не пришло (например, домен не разрешён в Инфоклинике), — false.
 */
export async function mountWidget(container, path = '', timeout = 9000) {
	const ok = await loadSdk();
	if (!ok || !container) return false;
	container.innerHTML = '';
	return new Promise((res) => {
		let done = false;
		const t = setTimeout(() => !done && res(false), timeout);
		try {
			const w = new window.WrEmbedded({ container, wr2: true, ...(path ? { path } : {}) });
			w.on?.('init', () => {
				done = true;
				clearTimeout(t);
				res(true);
			});
		} catch {
			clearTimeout(t);
			res(false);
		}
	});
}

/** Ссылка на запись в новой вкладке — запасной путь, если виджет не встроился */
export const externalLink = (path) => (path ? LK_URL + path : GENERAL_URL);
