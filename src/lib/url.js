// Базовый путь сайта: '' на ilab-clinic.ru, '/ilab-clinic' на GitHub Pages (задаётся при сборке через BASE_PATH)
/* global __BASE__ */
export const BASE = __BASE__;

/** Добавляет базовый путь к внутренней ссылке (/ceny.html → /ilab-clinic/ceny.html) */
export function u(path) {
	if (typeof path !== 'string' || !path.startsWith('/') || path.startsWith('//')) return path;
	return BASE + path;
}

/** То же для HTML-текста страниц: href="/..." и src="/..." */
export function prefixHtml(html) {
	if (!BASE) return html;
	return html.replace(/(\s(?:href|src))="\/(?!\/)/g, `$1="${BASE}/`);
}

/** Путь без базового префикса — для ссылки на ту же страницу текущего сайта */
export function stripBase(pathname) {
	return BASE && pathname.startsWith(BASE) ? pathname.slice(BASE.length) || '/' : pathname;
}
