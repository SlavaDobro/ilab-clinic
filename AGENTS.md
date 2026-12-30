# AGENTS.md — ilab-clinic.ru (редизайн, Astro)

Сайт живёт в папке `astro/` (Astro 5 + Svelte 5, обычный CSS). Все команды выполняются из `astro/`.

## Команды
- Установка: `npm ci`
- Дев-сервер: `npm run dev` (http://localhost:4321)
- Сборка: `npm run build` → `astro/dist` (сейчас 212 страниц; страницы вида `/slug.html`, как на старом сайте)
- Проверка типов: `npx svelte-check --threshold error` (должно быть 0 ошибок); `npm run check` (astro check)
- Тестов нет. Проверка = сборка + svelte-check + скриншоты на ~1440 и 390/375/320 px.
- Сборка под подпапку GitHub Pages: переменная `BASE_PATH=/ilab-clinic` (в Git Bash путь портится, запускать из PowerShell). Все ссылки строятся через `base` из `src/site/data.ts`.
- `npm run extract` — перенос контента из бэкапа старого WordPress (`../../backup09122026`) в JSON. Нужен только при обновлении контента.

## Где что
- Оболочка (шапка, меню, нижняя панель на телефоне, подвал): `src/site/Layout.astro`, общие стили и токены: `src/site/c.css`. Маскота и умного помощника на сайте нет и возвращать их нельзя (решение заказчика, 2026-12-14).
- Главная: `src/pages/index.astro` + `Stories.svelte` (истории), `HeroSlides.svelte`, `BeforeAfter.svelte`. Схема тела МРТ/КТ (`BodyScan.svelte`) и `Compare.astro` — только на `diagnostika.astro` (просьба клиента 22.12.2026), на главную не возвращать.
- Картинки `public/img/`: `node scripts/site-images.mjs ../../assets/redesign` (из `astro/`).
- Баннеры главной (`b-*.webp`): `node scripts/banners.mjs ../../assets/banners`; у каждой картинки свой кадр для телефона (`CROP`).
- Фото в шапке отделений `public/dept/photo/`: `node scripts/dept-photos.mjs ../../assets/dept-photos` (из `astro/`). Нет файла для отделения — шапка без фото, только иконка.
- Запись: `specialisty.html?who=adult|kids&spec=…&address=…` (фильтры каталога), `kontakty.html?service=…#callback` (тема звонка).
- Текстовые страницы старого сайта (пациентам, политика, лицензии, онлайн-консультация): `src/site/InfoPage.astro` + `src/data/pages.json`.
- Каталог врачей и фильтры: `src/site/DoctorsAsk.svelte`. Врачи по одной услуге (`?service=`, кнопки «До и после»): `SERVICES` в `src/site/specialties.ts`, список подтверждает клиника.
- Ряды карточек на телефоне (`.c-rail`): стрелки и счётчик добавляет `src/site/rail.ts`.
- Отделения клиники: 19 направлений по списку клиента от 22.12.2026 — `CLINIC_DEPTS` в `src/site/services-data.ts`; остальные отделения старого сайта — `OTHER_DEPTS` («Ещё в клинике»). Названия и состав не выдумывать.
- «Отделения» = `/otdeleniya.html` (19 карточек), «Услуги и цены» = `/ceny.html` (поиск и прайс, `src/site/PricesAsk.svelte`, `?q=`, `?dept=`) — как адреса на старом сайте. Пересылки со старых адресов: `src/site/Forward.astro` (`ginekologiya.html`, `detskoe-otdelenie.html`).
- Страница отделения (`src/site/DeptPage.astro`): описание из бэкапа, врачи, «До и после», «Предложения отделения» (`src/data/offers.json` — страница «Акции» старого сайта), виды услуг, цены со ссылкой в «Услуги и цены».
- Иконки отделений: `public/dept/<id>.webp` (сгенерированы через ChatGPT), исходники в `ilab-clinic.ru/assets/dept-icons/`, конвертация `node scripts/dept-icons.mjs ../../assets/dept-icons` (из `astro/`). Краткое описание отделения — `lead` в `CLINIC_DEPTS`, только по тексту из бэкапа.
- «До и после» — только сгенерированные через ChatGPT иллюстрации с подписью, что это не фото пациентов клиники. Чужие фото из интернета не брать (авторские права и персональные данные). Исходники: `ilab-clinic.ru/assets/before-after/`, в сайт: `node scripts/ba-webp.mjs ../../assets/before-after` (из `astro/`) → `public/ba/*.webp`; список по отделениям — `BEFORE_AFTER` в `services-data.ts`.
- Отзывы: `src/data/reviews.json`, только с сайта клиники (`scripts/reviews-import.mjs`, без почты, IP и фамилий). Ссылок на ПроДокторов и 2ГИС на сайте нет. Оценка врача — только цифра из его отзывов («★ 5,0»). Врачу без отзывов оценка не показывается: ни средняя клиники, ни выдуманная. Оценка клиники на Яндекс Картах — `YANDEX` в `src/lib/reviews.ts`, обновлять вместе с датой; тексты отзывов Яндекса показывать только официальным виджетом.
- Стаж: `src/data/doctor-since.json`, год окончания института у каждого врача (`null`, если клиника года не дала). Число лет считается от текущего года в браузере.
- Цена приёма в карточке: `firstVisitPrice()` в `src/lib/data.ts` — строка прайса с фамилией и инициалами врача, затем специальность целым словом; акционные строки не берутся, названное клиникой вручную — `VISIT_PRICE`.
- Запись: `src/data/booking.json` — коды врачей в Инфоклинике (`node scripts/booking-codes.mjs [файл]`, обновлять при смене врачей), `bookingHref()` в `src/site/data.ts`. Окно встраивается только на https://ilab-clinic.ru.
- Код виджета онлайн-записи у каждого врача свой: `src/data/booking-widgets.json` (`doctors`: id врача → html). При переносе страниц эти блоки и ссылки кнопок на `#booking` не терять.
- Сверка с действующим сайтом: `scripts/live-update.mjs` (цены, акции), `scripts/live-pages.mjs` (ОМС, конференц-зал).
- Адреса `src/data/addresses.json`: `main` — три клиники для шапки и записи, `dental` — стоматологии (только подвал и контакты).
- Версия для слабовидящих: `src/site/Vision.astro` + `vision.css` (атрибуты `data-vi*` на `<html>`). Новые блоки проверять и в ней, размер «очень крупный».
- SEO-переезд: `docs/seo/karta-adresov.xlsx` (все адреса старого сайта и что с ними делать) и `docs/seo/redirects.csv` (301 для сервера). Новые страницы и смена адресов — сверять с картой.
- Файлы в CRLF: при правке скриптами сохранять `\r\n`.

## WordPress: главная, «Специалисты», врачи, «МРТ и КТ», «Цены» (`wordpress/`)
- Плагин `wordpress/ilab-home` (1.4.3, версия записана в `ilab-home.php` в двух местах) подменяет на WordPress-сайте главную, `/specialisty.html`, страницы врачей, `/diagnostika.html` и `/ceny.html`. Компоненты в `wordpress/app`: `Shell.svelte` (повторяет `Layout.astro`), `HomeApp`, `DoctorsApp`, `DoctorApp` (повторяет `DoctorPage.astro`), `ScanApp` (повторяет `diagnostika.astro`), `PricesApp` (повторяет `ceny.astro`). Острова и данные общие с `astro/src/site`, стили `.astro` подставляет сборка (`<style from="…astro …">`). Правку разметки в `.astro` повторить в `wordpress/app`.
- Сборка из `repo/`: сначала `cd astro && npm run build` (даёт `dist/wp-home.json`, `dist/wp-doctors.json` и `dist/wp-prices.json`), потом `node wordpress/build.mjs` → `ilab-home/assets` (`app.*` — главная, `doctors.*` — каталог, `doctor.*` — врач, `scan.*` — МРТ, `prices.*` — цены), `inc/templates.php`, `data/seed.json`, `data/doctors.json`, `data/doctor-pages.json`, `data/prices.json`. Сгенерированные файлы коммитятся.
- Админка: «Новая главная» и «МРТ и КТ» (`inc/schema.php`, `inc/admin.php`), «Специалисты» (`inc/admin-doctors.php`). В опциях `ilab_home_content` и `ilab_doctors` лежит только изменённое. Показ: `ilab_home_settings` = `mode`, `doctors`, `doctor`, `scan` со значениями `editors` / `all` и `demo` (пример времени). Форма уходит на сервер одним полем `ilh_json`.
- Новая версия плагина: поменять версию в `ilab-home.php`. `data/previous.json` — отметки текстов 1.1.0, делается `tools/previous.php`, при сборке не меняется.
- Стенд: `bash wordpress/stand.sh` (Docker, копия из бэкапа) → http://localhost:8094, вход standadmin / stand-local-only. wp-cli: `MSYS_NO_PATHCONV=1 docker compose run --rm -T --entrypoint php cli -d memory_limit=1024M /usr/local/bin/wp --skip-plugins --skip-themes …` из `wordpress/`. `stand.sh` чистит `wp-content/plugins`, не трогая смонтированную папку `ilab-home`; не возвращать там `rm -rf` всей папки — он стёр бы исходники плагина на диске.
- Проверка: `node wordpress/tools/parity.mjs http://localhost:8094/<страница>` → «same»; `node wordpress/tools/schedule-check.mjs` (графики в PHP как на сайте) → «same»; затем сравнить со сборкой Astro геометрию на 1440/390/320 и текст: пробел на краю `{#if}` и `<span>` Svelte отбрасывает, размеры этого не показывают, писать `{' '}`.
- На сайте клиники `/specialisty.html` — страница 13 с плагином Page Links To (ведёт на специалистов поликлиники). Плагин снимает это перенаправление, только пока новая страница показывается.
- Выдача: `python wordpress/package.py` → `wordpress/dist/ilab-home.zip`, копию и `ПРОЧТИ.md` положить в `ilab-clinic.ru/wordpress-gotovo/`.
- В Svelte-компонентах, которые идут в PHP, нельзя `Intl.*` и `new` неизвестных классов: рантайм их не знает. Числа — `toLocaleString('ru-RU')`.
- test.ilab-clinic.ru открывается и отсюда: проверять как посетитель (curl, встроенный браузер). Ставит, обновляет и настраивает плагин только пользователь, в админку не входить.
- Чат Verbox на localhost не грузится. Его кнопку и приглашение проверять на test.ilab-clinic.ru; через ~8 с Verbox сам показывает приглашение `.popup-notification`.

## Без разрешения пользователя нельзя
- Пушить в `main`: пуш сразу публикует сайт на https://slavadobro.github.io/ilab-clinic/ (`.github/workflows/pages.yml`).
- Трогать WordPress/хостинг старого сайта.
- Скачивать файлы.
- Брать персональные данные из дампа старого сайта (отзывы с почтой/IP, заявки, пользователи). Отзывы брать только очищенными, как в `reviews-import.mjs`.
- Выдумывать цены, отзывы, врачей и слоты записи.

## Всегда
- Коммиты только от имени пользователя, без `Co-Authored-By` и упоминаний Claude/Anthropic.
- Картинки и SVG-арт генерируются через ChatGPT/Codex, не рисуются вручную.
- ПК и мобила вместе; уважать `prefers-reduced-motion`.
- После задачи дописать запись в `PROGRESS.md` (сверху, с датой).
