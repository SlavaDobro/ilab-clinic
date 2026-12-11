# AGENTS.md — ilab-clinic.ru (редизайн, Astro)

Сайт живёт в папке `astro/` (Astro 5 + Svelte 5, обычный CSS). Все команды выполняются из `astro/`.

## Команды
- Установка: `npm ci`
- Дев-сервер: `npm run dev` (http://localhost:4321)
- Сборка: `npm run build` → `astro/dist` (сейчас 197 страниц; страницы вида `/slug.html`, как на старом сайте)
- Проверка типов: `npx svelte-check --threshold error` (должно быть 0 ошибок); `npm run check` (astro check)
- Тестов нет. Проверка = сборка + svelte-check + скриншоты на ~1440 и 390/375/320 px.
- Сборка под подпапку GitHub Pages: переменная `BASE_PATH=/ilab-clinic` (в Git Bash путь портится, запускать из PowerShell). Все ссылки строятся через `base` из `src/site/data.ts`.
- `npm run extract` — перенос контента из бэкапа старого WordPress (`../../backup09122026`) в JSON. Нужен только при обновлении контента.

## Где что
- Оболочка (хедер, нижний док, Лаби): `src/site/Layout.astro`, стили `src/site/c.css`.
- Помощник: `src/site/Assistant.svelte`; маскот Лаби (SVG, эмоции): `src/site/mascot.ts`.
- Каталог врачей и фильтры: `src/site/DoctorsAsk.svelte`.
- Отделения клиники: ровно 15, как в блоке «Выберите отделение клиники» на главной старого сайта (бэкап, wp_posts) — `CLINIC_DEPTS` в `src/site/services-data.ts`. Названия и состав сверять с бэкапом, не выдумывать группы.
- «Услуги и цены» (`/otdeleniya.html`): отделения + прайс (`src/site/PricesAsk.svelte`). Старые адреса пересылаются через `src/site/Forward.astro` (`ceny.html`, `ginekologiya.html`, `detskoe-otdelenie.html`).
- Файлы в CRLF: при правке скриптами сохранять `\r\n`.

## Без разрешения пользователя нельзя
- Пушить в `main`: пуш сразу публикует сайт на https://slavadobro.github.io/ilab-clinic/ (`.github/workflows/pages.yml`).
- Трогать WordPress/хостинг старого сайта.
- Скачивать файлы.
- Брать персональные данные из дампа старого сайта (отзывы с почтой/IP, заявки, пользователи). Отзывы на сайте — демо-заглушки.
- Выдумывать цены, отзывы, врачей и слоты записи.

## Всегда
- Коммиты только от имени пользователя, без `Co-Authored-By` и упоминаний Claude/Anthropic.
- Картинки и SVG-арт генерируются через ChatGPT/Codex, не рисуются вручную.
- ПК и мобила вместе; уважать `prefers-reduced-motion`.
- После задачи дописать запись в `PROGRESS.md` (сверху, с датой).
