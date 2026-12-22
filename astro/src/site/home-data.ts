// Everything the home page shows: shared by src/pages/index.astro and the WordPress seed (src/pages/wp-home.json.ts).
import type { Story } from './Stories.svelte';
import { SPECIALTIES } from './specialties';
import { pageHref, doctorHref, deptHref, compactDoctors, popularLabs, base, doctorsWord, yearsWord, PHONE, PHONE_HREF, type CDoc } from './data';
import { CLINIC_DEPTS, BEFORE_AFTER, bookingQuery, clinicDeptName, deptOffers, DEPT_ICON_FILE, deptIconHref } from './services-data';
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

  // ---------- banner: the clinic as a whole first, then its main directions ----------
  const scanTop = `${pageHref('scan')}#mri-ct`;
  const slides = [
    { id: 'clinic', tab: 'Все направления', img: 'clinic', title: 'Многопрофильная клиника в Нижнем Новгороде', text: `${CLINIC_DEPTS.length} направлений для взрослых и детей: операции и стационар, кардиохирургия, стоматология, ЭКО, томография. Принимаем каждый день с 8:00 до 20:00.`, cta: 'Выбрать врача', href: pageHref('doctors'), cta2: 'Все отделения', href2: pageHref('services') },
    joint && { id: 'surgery', tab: 'Хирургия', img: 'surgery', title: 'Операционный блок и стационар', text: `Абдоминальная хирургия, гинекология, урология, флебология, травматология. Замена тазобедренного сустава ${rub(joint)} без стоимости протеза.`, cta: 'Центр хирургии', href: deptHref('xirurgiya'), cta2: 'Замена суставов', href2: deptHref('travmatologiya-i-ortopediya') },
    angio && stent && { id: 'cardio', tab: 'Кардиохирургия', img: 'cardio', title: 'Диагностика и стентирование сосудов сердца', text: `Коронарография ${rub(angio)}. Стентирование коронарной артерии ${rub(stent)} без стоимости стента.`, cta: 'Центр кардиохирургии', href: deptHref('tsentr-kardiologii'), cta2: 'Врачи-кардиологи', href2: book('Кардиолог') },
    braces?.price && { id: 'braces', tab: 'ИмиджБрекетЛаб', img: 'dental', title: `Брекеты за ${rub(braces.price)}`, text: 'Установка металлической брекет-системы. План лечения и полную стоимость врач назовёт после осмотра.', cta: 'Выбрать ортодонта', href: book('Ортодонт'), cta2: 'Об ИмиджБрекетЛаб', href2: deptHref('ortodonticheskaya-klinika') },
    pediatr && { id: 'kids', tab: 'ИмиджКроха', img: 'kids', title: 'Детская клиника «ИмиджКроха»', text: `Первичный приём педиатра ${rub(pediatr.price)}. Невролог, ЛОР, офтальмолог и стоматолог принимают здесь же.`, cta: 'Детские врачи', href: `${pageHref('doctors')}?kids=1`, cta2: 'Об отделении', href2: deptHref('imagekroha') },
    { id: 'scan', tab: 'МРТ и КТ', img: 'mri', title: 'МРТ и КТ каждый день', text: `МРТ от ${rub(min('mri'))}, КТ от ${rub(min('ct'))}. Покажите на схеме тела, что нужно обследовать, и узнайте цену.`, cta: 'Выбрать исследование', href: scanTop, cta2: 'Как подготовиться', href2: `${pageHref('scan')}#prep` },
  ].filter(Boolean) as any[];

  // ---------- stories ----------
  const price = (p: number | null) => (p == null ? '' : p === 0 ? 'бесплатно' : `от ${rub(p)}`);
  const docSlide = (d: CDoc) => ({
    kind: 'doctor' as const, img: d.photo, title: d.name, text: d.specs.slice(0, 2).join(', '),
    facts: [d.since ? ['Стаж', `${2026 - d.since} ${yearsWord(2026 - d.since)}`] : null, d.price != null ? ['Приём врача', price(d.price)] : null].filter(Boolean) as [string, string][],
    cta: 'Записаться', href: `${d.href}#booking`, cta2: 'О враче', href2: d.href,
  });
  const storyDocs = HOME_DOCTORS.slice(4).map((id) => byId.get(id)!).filter((d) => d?.photo);
  const z = (id: string) => zones.find((x) => x.id === id)!;
  const offerItems = ['stomatologiya', 'diagnosticheskoe-otdelenie', 'kosmetologiya'].flatMap((id) => deptOffers(id).filter((o) => (o.price ?? 0) > 0).slice(0, 2)).slice(0, 5);
  const stories = [
    storyDocs.length && { id: 'doctors', title: 'Наши врачи', cover: storyDocs[0].photo, slides: storyDocs.map(docSlide) },
    joint && angio && stent && { id: 'surgery', title: 'Хирургия', cover: `${img}/st-surgery.webp`, slides: [
      { kind: 'photo', img: `${img}/surgery-m.webp`, title: 'Операционный блок и стационар', text: 'Плановые операции: хирургия, гинекология, урология, флебология, травматология.', cta: 'Центр хирургии', href: deptHref('xirurgiya'), cta2: 'Хирурги', href2: book('Хирург') },
      { kind: 'prices', title: 'Цены на операции', items: [
        { name: 'Замена тазобедренного сустава, без протеза', price: rub(joint) },
        { name: 'Коронарография', price: rub(angio) },
        { name: 'Стентирование коронарной артерии, без стента', price: rub(stent) },
      ], cta: 'Все цены', href: pageHref('prices') },
    ] },
    { id: 'mri', title: 'МРТ', cover: `${img}/st-mri.webp`, slides: [
      { kind: 'photo', img: `${img}/mri-m.webp`, title: 'МРТ: 20–40 минут без облучения', text: 'Хорошо видны мозг, связки, хрящи, диски и внутренние органы.', cta: 'Выбрать область', href: scanTop, cta2: 'Все цены', href2: `${pageHref('scan')}#prices` },
      { kind: 'prices', title: 'Цены на МРТ', items: [z('head').mri[0], z('spine').mri[0], z('joints').mri[0]].filter(Boolean).map((s) => ({ name: s.name, price: rub(s.price) })), cta: 'Записаться', href: `${pageHref('contacts')}?service=${encodeURIComponent('МРТ')}#callback` },
      { kind: 'photo', img: `${img}/body-mri.webp`, pos: '50% 0', title: 'Как подготовиться к МРТ', text: 'Снимите всё металлическое. Обязательно предупредите о кардиостимуляторе и имплантах.', cta: 'Подробнее о подготовке', href: `${pageHref('scan')}#prep` },
    ] },
    { id: 'ct', title: 'КТ', cover: `${img}/st-ct.webp`, slides: [
      { kind: 'photo', img: `${img}/body-ct.webp`, pos: '50% 0', title: 'КТ занимает 5–15 минут', text: 'Хорошо видны кости, лёгкие, камни и свежие травмы. Есть небольшая доза облучения.', cta: 'Цены и подготовка', href: pageHref('scan') },
      { kind: 'prices', title: 'Цены на КТ', items: [z('chest').ct[0], z('head').ct[0], z('abdomen').ct[0]].filter(Boolean).map((s) => ({ name: s.name, price: rub(s.price) })), cta: 'Записаться', href: `${pageHref('contacts')}?service=${encodeURIComponent('КТ')}#callback` },
    ] },
    { id: 'dental', title: 'Стоматология', cover: `${img}/st-dental.webp`, slides: [
      { kind: 'photo', img: `${img}/dental-m.webp`, title: 'Брекеты и лечение зубов', text: 'Ортодонты, терапевты, хирурги и ортопеды в одном отделении.', cta: 'Врачи-стоматологи', href: book('Стоматолог'), cta2: 'Об отделении', href2: deptHref('stomatologiya') },
      { kind: 'prices', title: 'Цены в стоматологии', items: dental.slice(0, 4).map((i) => ({ name: i.name, price: rub(i.price) })), cta: 'Все цены', href: `${pageHref('prices')}?dept=stomatologiya` },
    ] },
    { id: 'kids', title: 'ИмиджКроха', cover: `${img}/st-kids.webp`, slides: [
      { kind: 'photo', img: `${img}/kids-m.webp`, pos: '50% 20%', title: 'Детская клиника «ИмиджКроха»', text: 'Педиатр и узкие детские специалисты.', cta: 'Детские врачи', href: `${pageHref('doctors')}?kids=1`, cta2: 'Об отделении', href2: deptHref('imagekroha') },
      kidsPrices.length > 1 && { kind: 'prices', title: 'Первичный приём детских врачей', items: kidsPrices.slice(0, 4).map((i) => ({ name: i.name, price: rub(i.price) })), cta: 'Выбрать врача', href: `${pageHref('doctors')}?kids=1` },
    ].filter(Boolean) },
    { id: 'labs', title: 'Анализы', cover: `${img}/st-lab.webp`, slides: [
      { kind: 'photo', img: `${img}/lab.webp`, pos: '50% 20%', title: 'Собственная лаборатория', text: 'Сдать анализы можно на Казанском шоссе и на улице Новой.', cta: 'Найти анализ', href: pageHref('labs'), cta2: 'Результаты', href2: 'https://lk.ilab-clinic.ru/' },
      { kind: 'prices', title: 'Частые анализы', items: labs.slice(0, 5).map((i) => ({ name: i.name, price: rub(i.price) })), cta: 'Все анализы', href: pageHref('labs') },
    ] },
    offerItems.length && { id: 'offers', title: 'Акции', cover: deptIconHref('kosmetologiya'), slides: [
      { kind: 'prices', title: 'Специальные предложения', items: offerItems.map((o) => ({ name: o.name, price: rub(o.price) })), cta: 'Все предложения', href: `${base}/specialnye-predlogeniya.html` },
    ] },
  ].filter(Boolean) as Story[];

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
    const q = bookingQuery(id);
    return { ...c, dept: clinicDeptName(id), deptHref: deptHref(id), bookHref: q ? pageHref('doctors') + q : null };
  }));

  const avg = CLINIC_RATING;
  const quotes = reviews.filter((r) => r.rating === 5 && r.doctorId && r.text.length < 190).filter((r, i, arr) => arr.findIndex((x) => x.text === r.text || x.name === r.name || x.doctorId === r.doctorId) === i).slice(0, 3);
  const quoteDoc = (id: string | null) => (id ? doctors.find((d) => d.id === id) : null);
  const tel = (p: string) => `tel:${p.replace(/[^+\d]/g, '')}`;
  return { img, all, byId, homeDocs, mainAddrs, specs, book, zones, min, kidsPrices, pediatr, dental, braces, labs, slides, price, docSlide, storyDocs, z, offerItems, stories, quick, bookMap, depts, cases, avg, quotes, quoteDoc, tel };
}
