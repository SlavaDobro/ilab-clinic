// Everything the home page shows: shared by src/pages/index.astro and the WordPress seed (src/pages/wp-home.json.ts).
import type { Story } from './Stories.svelte';
import { SPECIALTIES } from './specialties';
import { pageHref, doctorHref, deptHref, compactDoctors, popularLabs, base, doctorsWord, yearsWord, PHONE, PHONE_HREF, type CDoc } from './data';
import { CLINIC_DEPTS, BEFORE_AFTER, caseQuery, clinicDeptName, deptOffers, DEPT_ICON_FILE, deptIconHref } from './services-data';
import { addresses, deptById, doctors, rub } from '../lib/data';
import { HOME_DOCTORS, scanZones, dentalTop, priceOf } from '../lib/featured';
import { reviews, CLINIC_RATING } from '../lib/reviews';
/** hasFile: whether a file exists, path relative to astro/ (node:fs lives in the callers, as in the .astro pages). */
export async function homeData(hasFile: (rel: string) => boolean) {

  const img = `${base}/img`;
  const all = await compactDoctors(360);
  const byId = new Map(all.map((d) => [d.id, d]));
  const homeDocs = HOME_DOCTORS.map((id) => byId.get(id)!).filter(Boolean).slice(0, 4);
  const mainAddrs = addresses.filter((a) => a.main);
  const specs = SPECIALTIES.filter((s) => all.some((d) => s.stems.some((x) => d.role.toLowerCase().includes(x)))).toSorted((a, b) => a.label.localeCompare(b.label, 'ru'));
  const book = (label: string) => `${pageHref('doctors')}?spec=${encodeURIComponent(label)}`;

  // ---------- prices ----------
  const zones = scanZones();
  const min = (k: 'mri' | 'ct') => Math.min(...zones.flatMap((z) => z[k].map((s) => s.price)));
  const kidsPrices = (deptById.get('imagekroha')?.prices ?? [])
    .flatMap((pl) => pl.sections.flatMap((s) => s.items))
    .filter((i) => i.price && /^Первичный прием (\(осмотр, консультация\) )?(врача-)?(педиатра|детского невролога|детского отоларинголога|детского офтальмолога)$/i.test(i.name.trim()))
    .map((i) => ({ name: i.name.replace(/^Первичный прием (\(осмотр, консультация\) )?(врача-)?/i, 'Приём ').replace(/детского /i, 'детского '), price: i.price! }));
  const pediatr = kidsPrices.find((p) => /педиатра/i.test(p.name));
  const dental = dentalTop();
  const braces = deptOffers('stomatologiya').find((o) => /металлических брекет/i.test(o.name));
  const labs = popularLabs();

  const joint = priceOf('travmatologiya-i-ortopediya', /эндопротезирован.*тазобедренн/i);
  const angio = priceOf('tsentr-kardiologii', /коронарограф/i);
  const stent = priceOf('tsentr-kardiologii', /стентирован.*коронарн/i);

  // ---------- banner ----------
  const scanTop = `${pageHref('scan')}#mri-ct`;
  // The ten banners, their order and services come from the clinic's list of 23.12.2026. Prices are shown only where the clinic named them:
  // ЭКО and МРТ are read from the price list, the yearly patronage (35 000 ₽) is not in the price list yet and stands as in that letter.
  const eko = deptOffers('eko-v-imidzhlab').find((o) => /^ЭКО под ключ/i.test(o.name))?.price ?? 140000;
  const brain = priceOf('diagnosticheskoe-otdelenie', /томография МРТ головного мозга/i) ?? 5500;
  const slides = [
    { id: 'neuro', tab: 'Нейрохирургия', kicker: 'Центр нейрохирургии', title: 'Удаление грыжи позвоночника', text: 'Под контролем С-дуги', cta: 'О центре', href: deptHref('tsentr-nejrohirurgii'), cta2: 'Нейрохирурги', href2: book('Нейрохирург') },
    { id: 'trauma', tab: 'Ортопедия', kicker: 'Центр травматологии и ортопедии', title: 'Диагностическая артроскопия', cta: 'О центре', href: deptHref('travmatologiya-i-ortopediya'), cta2: 'Травматологи', href2: book('Травматолог-ортопед') },
    { id: 'cardio', tab: 'Кардиохирургия', kicker: 'Центр кардиохирургии', lines: ['Коронарография', 'Стентирование сосудов'], cta: 'О центре', href: deptHref('tsentr-kardiologii'), cta2: 'Кардиологи', href2: book('Кардиолог') },
    { id: 'eko', tab: 'ЭКО', kicker: 'Центр ЭКО и генетической диагностики', title: 'ЭКО под ключ', price: rub(eko), cta: 'О центре', href: deptHref('eko-v-imidzhlab'), cta2: 'Репродуктологи', href2: book('Репродуктолог') },
    { id: 'kosmo', tab: 'Косметология', kicker: 'Центр аппаратной косметологии', lines: ['Фотоомоложение', 'SMAS-лифтинг', 'Игольчатый RF-лифтинг'], cta: 'О центре', href: deptHref('kosmetologiya'), cta2: 'Косметологи', href2: book('Косметолог') },
    { id: 'tomo', tab: 'Томография', kicker: 'Центр томографии', title: 'МРТ головного мозга', text: 'Аппарат 1,5 Тл', price: rub(brain), cta: 'Выбрать исследование', href: scanTop, cta2: 'Как подготовиться', href2: `${pageHref('scan')}#prep` },
    { id: 'patronage', tab: 'ИмиджКроха', kicker: 'Детская клиника «ИмиджКроха»', title: 'Годовой патронаж новорождённых', price: rub(35000), cta: 'О клинике', href: deptHref('imagekroha'), cta2: 'Детские врачи', href2: `${pageHref('doctors')}?kids=1` },
    { id: 'plastic', tab: 'Пластика', kicker: 'Клиника пластической хирургии', lines: ['Увеличение груди', 'Ринопластика', 'Блефаропластика'], cta: 'О клинике', href: deptHref('plasticheskaya-xirurgiya'), cta2: 'Пластические хирурги', href2: `${pageHref('doctors')}?q=${encodeURIComponent('Пластический хирург')}` },
    { id: 'phleb', tab: 'Флебология', kicker: 'Центр флебологии', title: 'Лазерное лечение варикоза', cta: 'О центре', href: deptHref('flebologicheskoe-otdelenie'), cta2: 'Флебологи', href2: book('Флеболог') },
    { id: 'gastro', tab: 'Гастроэнтерология', kicker: 'Гастроэнтерологический центр', title: 'ФГДС и колоноскопия во сне', text: 'Комфортная диагностика', cta: 'О центре', href: deptHref('gastroehnterolog'), cta2: 'Гастроэнтерологи', href2: book('Гастроэнтеролог') },
  ].map((s) => ({ ...s, title: s.title ?? s.lines!.join(', '), img: `b-${s.id}` }));

  // ---------- stories ----------
  const price = (p: number | null) => (p == null ? '' : p === 0 ? 'бесплатно' : `от ${rub(p)}`);
  const z = (id: string) => zones.find((x) => x.id === id)!;
  // The clinic's list of 23.12.2026: these eight directions, in this order, and nothing else. «Томография» is МРТ and КТ together.
  const lead = (id: string) => CLINIC_DEPTS.find((d) => d.id === id)!.lead;
  const priced = (rows: [string, number | null | undefined][]) => rows.flatMap(([name, p]) => (p ? [{ name, price: rub(p) }] : []));
  const allPrices = (id: string) => ({ cta: 'Все цены', href: `${pageHref('prices')}?dept=${id}` });
  const trauma = 'travmatologiya-i-ortopediya', plastic = 'plasticheskaya-xirurgiya', cosm = 'kosmetologiya';
  const stories = [
    { id: 'trauma', title: 'Травматология', cover: `${img}/st-trauma.webp`, slides: [
      { kind: 'photo', img: `${img}/s-trauma.webp`, title: 'Травматология и ортопедия', text: lead(trauma), cta: 'О центре', href: deptHref(trauma), cta2: 'Травматологи', href2: book('Травматолог-ортопед') },
      { kind: 'prices', title: 'Цены на операции', items: priced([
        ['Артроскопия коленного сустава', priceOf(trauma, /диагностическая артроскопия коленного/i)],
        ['Эндопротезирование коленного сустава', priceOf(trauma, /эндопротезирован.*коленн/i)],
        ['Эндопротезирование тазобедренного, без протеза', joint],
      ]), ...allPrices(trauma) },
    ] },
    { id: 'plastic', title: 'Пластическая хирургия', cover: `${img}/st-plastic.webp`, slides: [
      { kind: 'photo', img: `${img}/s-plastic.webp`, title: 'Клиника пластической хирургии', text: lead(plastic), cta: 'О клинике', href: deptHref(plastic), cta2: 'Хирурги', href2: `${pageHref('doctors')}?q=${encodeURIComponent('Пластический хирург')}` },
      { kind: 'prices', title: 'Цены на операции', items: priced([
        ['Ринопластика', priceOf(plastic, /^ринопластика/i)],
        ['Маммопластика подгрудным доступом', priceOf(plastic, /^маммопластика подгрудным/i)],
        ['Блефаропластика верхнего века, одна сторона', priceOf(plastic, /^блефаропластика верхнего/i)],
      ]), ...allPrices(plastic) },
    ] },
    { id: 'neuro', title: 'Нейрохирургия', cover: `${img}/st-neuro.webp`, slides: [
      { kind: 'photo', img: `${img}/s-neuro.webp`, title: 'Центр нейрохирургии', text: lead('tsentr-nejrohirurgii'), cta: 'О центре', href: deptHref('tsentr-nejrohirurgii'), cta2: 'Нейрохирурги', href2: book('Нейрохирург') },
      { kind: 'photo', img: `${img}/surgery-m.webp`, title: 'Эндоскопическое удаление грыжи диска', text: 'Разрез меньше 1 см, инструмент ведут под контролем рентгена. Большинство пациентов могут выписать в течение суток.', cta: 'Подробнее об операции', href: deptHref('tsentr-nejrohirurgii') },
    ] },
    { id: 'cardio', title: 'Кардиохирургия', cover: `${img}/st-cardio.webp`, slides: [
      { kind: 'photo', img: `${img}/s-cardio.webp`, title: 'Центр кардиохирургии', text: lead('tsentr-kardiologii'), cta: 'О центре', href: deptHref('tsentr-kardiologii'), cta2: 'Кардиологи', href2: book('Кардиолог') },
      { kind: 'prices', title: 'Цены в кардиохирургии', items: priced([['Коронарография', angio], ['Стентирование коронарной артерии, без стента', stent]]), ...allPrices('tsentr-kardiologii') },
    ] },
    { id: 'tomo', title: 'Томография', cover: `${img}/st-mri.webp`, slides: [
      { kind: 'photo', img: `${img}/s-tomo.webp`, title: 'МРТ: 20–40 минут без облучения', text: 'Хорошо видны мозг, связки, хрящи, диски и внутренние органы.', cta: 'Выбрать область', href: scanTop, cta2: 'Все цены', href2: `${pageHref('scan')}#prices` },
      { kind: 'prices', title: 'Цены на МРТ', items: [z('head').mri[0], z('spine').mri[0], z('joints').mri[0]].filter(Boolean).map((s) => ({ name: s.name, price: rub(s.price) })), cta: 'Записаться', href: `${pageHref('contacts')}?service=${encodeURIComponent('МРТ')}#callback` },
      { kind: 'photo', img: `${img}/body-ct.webp`, pos: '50% 0', title: 'КТ занимает 5–15 минут', text: 'Хорошо видны кости, лёгкие, камни и свежие травмы. Есть небольшая доза облучения.', cta: 'Цены и подготовка', href: pageHref('scan') },
      { kind: 'prices', bg: `${img}/body-ct.webp`, pos: '50% 0', title: 'Цены на КТ', items: [z('chest').ct[0], z('head').ct[0], z('abdomen').ct[0]].filter(Boolean).map((s) => ({ name: s.name, price: rub(s.price) })), cta: 'Записаться', href: `${pageHref('contacts')}?service=${encodeURIComponent('КТ')}#callback` },
      { kind: 'photo', img: `${img}/body-mri.webp`, pos: '50% 0', title: 'Как подготовиться к МРТ', text: 'Снимите всё металлическое. Обязательно предупредите о кардиостимуляторе и имплантах.', cta: 'Подробнее о подготовке', href: `${pageHref('scan')}#prep` },
    ] },
    { id: 'kosmo', title: 'Косметология', cover: `${img}/st-kosmo.webp`, slides: [
      { kind: 'photo', img: `${img}/s-kosmo.webp`, title: 'Аппаратная косметология', text: 'Фотоомоложение, SMAS-лифтинг, игольчатый RF-лифтинг.', cta: 'О центре', href: deptHref(cosm), cta2: 'Косметологи', href2: book('Косметолог') },
      { kind: 'prices', title: 'Цены в косметологии', items: priced([
        ['Фотоомоложение IPL, всё лицо', deptOffers(cosm).find((o) => /^фотоомоложение ipl/i.test(o.name))?.price],
        ['Игольчатый RF-лифтинг лица', priceOf(cosm, /^микроигольчатый rf-лифтинг \(лицо\)/i)],
        ['RF-лифтинг без игл, лицо и шея', priceOf(cosm, /^неинвазивный rf-лифтинг/i)],
      ]), ...allPrices(cosm) },
    ] },
    { id: 'kids', title: 'ИмиджКроха', cover: `${img}/st-kids.webp`, slides: [
      { kind: 'photo', img: `${img}/kids-m.webp`, pos: '50% 20%', title: 'Детская клиника «ИмиджКроха»', text: 'Педиатр и узкие детские специалисты.', cta: 'Детские врачи', href: `${pageHref('doctors')}?kids=1`, cta2: 'О клинике', href2: deptHref('imagekroha') },
      kidsPrices.length > 1 && { kind: 'prices', title: 'Первичный приём детских врачей', items: kidsPrices.slice(0, 4).map((i) => ({ name: i.name, price: rub(i.price) })), cta: 'Выбрать врача', href: `${pageHref('doctors')}?kids=1` },
    ].filter(Boolean) },
    { id: 'dental', title: 'Имидж стоматология', cover: `${img}/st-dental.webp`, slides: [
      { kind: 'photo', img: `${img}/dental-m.webp`, title: 'Брекеты и лечение зубов', text: 'Ортодонты, терапевты, хирурги и ортопеды в одном отделении.', cta: 'Врачи-стоматологи', href: book('Стоматолог'), cta2: 'Об отделении', href2: deptHref('stomatologiya') },
      { kind: 'prices', title: 'Цены в стоматологии', items: dental.slice(0, 4).map((i) => ({ name: i.name, price: rub(i.price) })), ...allPrices('stomatologiya') },
    ] },
  ] as Story[];

  const quick = [
    { href: pageHref('prices'), t: 'Услуги и цены', s: 'Поиск по прайсу', icon: 'M9 20V4h4.8a4.2 4.2 0 0 1 0 8.4H7M7 16h7.5' },
    { href: pageHref('labs'), t: 'Анализы', s: 'Найти и узнать цену', icon: 'M9 3h6M10 3v6.2L5.2 17a2.6 2.6 0 0 0 2.2 4h9.2a2.6 2.6 0 0 0 2.2-4L14 9.2V3M7.5 14h9' },
    { href: 'https://lk.ilab-clinic.ru/', t: 'Результаты', s: 'Личный кабинет', icon: 'M7 3h7l4 4v14H7zM14 3v4h4M10 13l1.8 1.8L15 11.5' },
    { href: scanTop, t: 'МРТ и КТ', s: 'Схема тела, цены, подготовка', icon: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16ZM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM3 20h18' },
  ];

  const depts = CLINIC_DEPTS.map((d) => ({ ...d, icon: hasFile(DEPT_ICON_FILE(d.id)) ? deptIconHref(d.id) : null }));
  // Which specialties and clinics have doctors, for the booking form: an impossible pair cannot be chosen.
  const inWho = (d: CDoc, who: string) => (who === 'kids' ? d.kids : !d.kids || d.groups.some((g) => g !== 'detyam'));
  const bookMap = Object.fromEntries(['adults', 'kids'].map((who) => [who, Object.fromEntries([{ label: '', stems: [''] }, ...specs].map((s) => {
    const list = all.filter((d) => inWho(d, who) && s.stems.some((x) => d.role.toLowerCase().includes(x)));
    return [s.label, list.length ? mainAddrs.filter((a) => list.some((d) => d.addresses.includes(a.id))).map((a) => a.id) : null];
  }))]));
  const cases = ['stomatologiya', 'plasticheskaya-xirurgiya', 'kosmetologiya', 'travmatologiya-i-ortopediya'].flatMap((id) => (BEFORE_AFTER[id] ?? []).map((c) => {
    const q = caseQuery(c.file, id);
    return { ...c, dept: clinicDeptName(id), deptHref: deptHref(id), bookHref: q ? pageHref('doctors') + q : null };
  }));

  const avg = CLINIC_RATING;
  const quotes = reviews.filter((r) => r.rating === 5 && r.doctorId && r.text.length < 190).filter((r, i, arr) => arr.findIndex((x) => x.text === r.text || x.name === r.name || x.doctorId === r.doctorId) === i).slice(0, 3);
  const quoteDoc = (id: string | null) => (id ? doctors.find((d) => d.id === id) : null);
  const tel = (p: string) => `tel:${p.replace(/[^+\d]/g, '')}`;
  return { img, all, byId, homeDocs, mainAddrs, specs, book, zones, min, kidsPrices, pediatr, dental, braces, labs, slides, price, z, stories, quick, bookMap, depts, cases, avg, quotes, quoteDoc, tel };
}
