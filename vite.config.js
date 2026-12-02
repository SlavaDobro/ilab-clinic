import { defineConfig } from 'vite';
import { sveltekit } from '@sveltejs/kit/vite';
import adapter from '@sveltejs/adapter-static';

// BASE_PATH=/ilab-clinic — для GitHub Pages; на основном домене не задаётся
const base = process.env.BASE_PATH ?? '';
// NOINDEX=1 — закрыть копию от поисковиков (тестовые и демо-версии)
const noindex = process.env.NOINDEX === '1';

export default defineConfig({
	define: {
		__BASE__: JSON.stringify(base),
		__NOINDEX__: JSON.stringify(noindex)
	},
	plugins: [
		sveltekit({
			// Все страницы собираются в статичные HTML-файлы с теми же адресами,
			// что и на текущем сайте: /ortodonticheskaya-klinika.html и т.д.
			adapter: adapter({ fallback: '404.html' }),
			paths: { base },
			prerender: {
				crawl: false,
				entries: ['*'],
				handleHttpError: 'warn',
				handleMissingId: 'warn'
			}
		})
	]
});
