// Content of the pages the WordPress plugin shows (home, «МРТ и КТ», the header and the footer);
// repo/wordpress/build.mjs turns it into the plugin's seed. The same values the .astro pages render: every key is a block
// that can be edited in the admin, prices of whole blocks are recomputed there (wordpress/ilab-home/inc/content.php, ilh_derive).
import type { APIRoute } from 'astro';
import { homeData } from '../site/home-data';
import { pageHref, base, compactDoctors, doctorHref, PHONE, PHONE_HREF, RESERVE } from '../site/data';
import { CLINIC_DEPTS, OTHER_DEPTS } from '../site/services-data';
import { SPECIALTIES } from '../site/specialties';
import { priceTables, compareRows, uziGroups, scanDoctors, prep, always, NOTE_PRICES, NOTE_CONTRA } from '../site/scan-data';
import { addresses } from '../lib/data';
import { scanZones } from '../lib/featured';
import { wpPage as page, wpDept as dept } from '../site/wp-links';
import { ratingText, ratingsWord, formatDate, YANDEX, CLINIC_RATING } from '../lib/reviews';

export const GET: APIRoute = async () => {
  // Icons are assumed present here: wordpress/build.mjs stops with «missing picture» if one is not.
  const h = await homeData(() => true);
  const L = {
    home: pageHref('home'), doctors: pageHref('doctors'), services: pageHref('services'), prices: pageHref('prices'),
    labs: pageHref('labs'), reviews: pageHref('reviews'), contacts: pageHref('contacts'), scan: pageHref('scan'),
    offers: page('specialnye-predlogeniya'), patients: page('patsientam'), results: 'https://lk.ilab-clinic.ru/',
    policy: page('policy'), reserve: RESERVE,
  };
  const oms = [{ label: 'ЭКО по ОМС', href: page('eko-po-oms') }, { label: 'Томография по ОМС', href: page('kompyuternaya-tomografiya-po-oms') }];
  const data = {
    base,
    links: L,
    phone: PHONE, phoneHref: PHONE_HREF, hoursText: 'Ежедневно 8:00–20:00',
    oms,
    footer: {
      text: 'Многопрофильная клиника в Нижнем Новгороде. Принимаем каждый день с 8:00 до 20:00.',
      labTitle: 'Клиники ИмиджЛаб', dentTitle: 'Имидж Стоматология',
      lists: [
        { title: 'Разделы', items: [
          { label: 'Специалисты', href: L.doctors }, { label: 'Все отделения', href: L.services }, { label: 'Услуги и цены', href: L.prices }, { label: 'Анализы', href: L.labs },
          { label: 'МРТ и КТ', href: L.scan }, { label: 'Акции', href: L.offers }, { label: 'Отзывы', href: L.reviews }, { label: 'Контакты', href: L.contacts },
        ] },
        { title: 'Пациентам', items: [
          ...oms, { label: 'Подготовка к МРТ и КТ', href: `${L.scan}#prep` }, { label: 'Онлайн-консультация', href: page('online-consult') },
          { label: 'Онлайн-оплата', href: page('oplata') }, { label: 'Полезная информация', href: L.patients },
        ] },
        { title: 'О клинике', items: [
          { label: 'Новости', href: page('novosti') }, { label: 'Лицензии', href: page('licenzii') }, { label: 'Партнёры', href: page('partnery') },
          { label: 'Вакансии', href: page('vakansii') }, { label: 'Конференц-зал', href: page('konferenc-zal') },
        ] },
      ],
      depts: [...CLINIC_DEPTS, ...OTHER_DEPTS].map((d) => ({ label: d.name, href: dept(d.id) })),
      sites: [
        { label: 'Имидж Стоматология', href: 'https://istom.ru' }, { label: 'ИмиджКроха', href: 'https://ikroha.ru' }, { label: 'Женское здоровье и ЭКО', href: 'https://eko-ilab.ru' },
        { label: 'Пластическая хирургия', href: 'https://plastica-ilab.ru' }, { label: 'Гастроэнтерология', href: 'https://gastro-ilab.ru' }, { label: 'Галерея 32', href: 'https://dental-ilab.ru' },
      ],
    },
    socials: [{ label: 'Мы во ВКонтакте', href: 'https://vk.com/ilab_clinic' }],
    legal: { warn: NOTE_CONTRA, org: `ООО «ИмиджЛаб», Нижний Новгород. Цены на сайте справочные, точную стоимость уточняйте у администратора.` },
    addresses: addresses.map((a) => ({ id: a.id, title: a.title, full: a.full, phone: a.phone ?? '', hours: a.hours ?? '', note: a.note ?? '', main: !!a.main, dental: !!a.dental })),

    // ---------- home ----------
    intro: { title: 'Многопрофильная клиника в Нижнем Новгороде' },
    stories: h.stories,
    slides: h.slides,
    booking: { title: 'Запись на приём', specs: h.specs.map((s) => s.label), reserveText: 'Расписание всех врачей' },
    quick: h.quick,
    depts: h.depts.map((d) => ({ id: d.id, name: d.name, icon: d.icon, href: dept(d.id) })),
    deptsMore: 'Анализы, справки, реабилитация и другое',
    homeDoctors: h.homeDocs.map((d) => d.id),
    cases: h.cases.map((c) => ({ ...c, deptHref: dept(c.deptHref.replace(/^.*\/|\.html$/g, '')) })),
    reviews: {
      avg: YANDEX.rating, site: CLINIC_RATING, avgText: ratingText(YANDEX.rating), countText: `${YANDEX.ratings.toLocaleString('ru-RU')} ${ratingsWord(YANDEX.ratings)} на Яндекс Картах`,
      note: `Казанское шоссе, 7 к1, на ${YANDEX.checked}. Тексты отзывов с сайта клиники.`,
      quotes: h.quotes.map((r) => {
        const doc = h.quoteDoc(r.doctorId);
        return { name: r.name, rating: r.rating, date: r.date, dateText: formatDate(r.date), text: r.text, doctor: doc ? { name: doc.name, href: doctorHref(doc.id) } : null };
      }),
    },

    // ---------- «МРТ и КТ» ----------
    scan: {
      metaTitle: 'МРТ, КТ и УЗИ в ИмиджЛаб: цены и подготовка',
      metaDescription: 'МРТ 1,5 Тл, КТ, рентген и УЗИ в клинике ИмиджЛаб, Нижний Новгород: что покажет исследование, цены, подготовка, адреса и врачи-рентгенологи.',
      name: 'МРТ, КТ и УЗИ', lead: 'Какое исследование подойдёт, решает врач.', title: 'Выберите, что обследовать', zones: scanZones(),
    },
    compare: { title: 'Чем отличаются МРТ и КТ', rows: compareRows() },
    uzi: { title: 'УЗИ', count: 'Более 30 видов исследований', text: 'органы, сердце, сосуды, беременность, суставы', note: NOTE_PRICES, button: 'Записаться на УЗИ', groups: uziGroups() },
    scanPrices: { title: 'Все цены на МРТ, КТ и рентген', text: 'Полный прайс диагностического центра. Нажмите на раздел, чтобы открыть или свернуть.', note: NOTE_PRICES, tables: priceTables() },
    prep: { title: 'Как подготовиться', text: 'Общие правила. Точные правила для вашего исследования подскажет администратор при записи.', cards: prep, say: `${always} Точные правила подскажет администратор:` },
    scanDocs: { title: 'Врачи диагностики', text: 'Рентгенологи расшифровывают МРТ и КТ, врачи УЗИ проводят исследование сами.', ids: scanDoctors(await compactDoctors(360), 4).map((d) => d.id) },
    scanWhere: { title: 'Где сделать', text: 'Не все исследования проводятся по каждому адресу. Адрес исследования уточнит администратор при записи.' },
    // Not content: how a specialty of the booking form is found in the doctors' roles (the same list the catalogue uses).
    specStems: Object.fromEntries(SPECIALTIES.map((s) => [s.label, s.stems])),
  };
  return new Response(JSON.stringify(data), { headers: { 'Content-Type': 'application/json' } });
};
