// Home page data for the WordPress version (repo/wordpress/build.mjs turns it into the plugin's seed).
// The same values src/pages/index.astro renders, already formatted, so the WordPress template only prints them.
import type { APIRoute } from 'astro';
import { homeData } from '../site/home-data';
import { pageHref, base, doctorHref, doctorsWord, PHONE, PHONE_HREF } from '../site/data';
import { addresses, rub } from '../lib/data';
import { scanZones } from '../lib/featured';
import { reviews, ratingText, reviewsWord, formatDate } from '../lib/reviews';

export const GET: APIRoute = async () => {
  // Icons are assumed present here: wordpress/build.mjs stops with «missing picture» if one is not.
  const h = await homeData(() => true);
  const zones = scanZones();
  const min = (k: 'mri' | 'ct') => Math.min(...zones.flatMap((z) => z[k].map((s) => s.price)));
  const doctorsInBooking = addresses.filter((a) => h.all.some((d) => d.addresses.includes(a.id)));
  const data = {
    base,
    links: {
      home: pageHref('home'), doctors: pageHref('doctors'), services: pageHref('services'), prices: pageHref('prices'),
      labs: pageHref('labs'), reviews: pageHref('reviews'), contacts: pageHref('contacts'), scan: pageHref('scan'),
      offers: `${base}/specialnye-predlogeniya.html`, patients: `${base}/patsientam.html`, results: 'https://lk.ilab-clinic.ru/',
      online: `${base}/online-consult.html`, licenses: `${base}/licenzii.html`, policy: `${base}/policy.html`,
    },
    phone: PHONE, phoneHref: PHONE_HREF, hoursText: 'Ежедневно 8:00–20:00',
    socials: [{ label: 'Telegram', href: '' }, { label: 'MAX', href: '' }, { label: 'ВКонтакте', href: '' }],
    legal: { warn: 'Имеются противопоказания, необходима консультация специалиста.', org: 'ООО «ИмиджЛаб», Нижний Новгород. Цены на сайте справочные, точную стоимость уточняйте у администратора.' },
    addresses: addresses.map((a) => ({ id: a.id, title: a.title, phone: a.phone ?? '', hours: a.hours ?? '', note: a.note ?? '' })),
    stories: h.stories,
    slides: h.slides,
    booking: { specs: h.specs.map((s) => s.label), addresses: doctorsInBooking.map((a) => ({ id: a.id, title: a.title })) },
    quick: h.quick,
    scan: { title: 'Что нужно обследовать?', zones, moreHref: pageHref('scan'), bookHref: pageHref('contacts') },
    compare: {
      title: 'Чем отличаются МРТ и КТ',
      text: 'Оба метода показывают тело послойно, но видят разное. Если направления нет, начните с приёма врача.',
      rows: [
        ['Как работает', 'Магнитное поле и радиоволны', 'Рентгеновское излучение'],
        ['Облучение', 'Нет', 'Есть, небольшая доза'],
        ['Лучше видно', 'Мозг, связки, хрящи, диски, органы', 'Кости, лёгкие, камни, свежие травмы'],
        ['Длительность', '20–40 минут', '5–15 минут'],
        ['Ограничения', 'Кардиостимулятор и металл в теле', 'Беременность'],
        ['Стоимость', `от ${rub(min('mri'))}`, `от ${rub(min('ct'))}`],
      ],
    },
    depts: h.depts.map((d) => ({ id: d.id, name: d.name, lead: d.lead, icon: d.icon, href: d.id === 'laboratornye-issledovaniya' ? pageHref('labs') : `${base}/${d.id}.html` })),
    doctors: { total: h.all.length, totalText: `Все ${h.all.length} ${doctorsWord(h.all.length)}`, list: h.homeDocs },
    cases: h.cases,
    reviews: {
      avg: h.avg, avgText: ratingText(h.avg), countText: `${reviews.length} ${reviewsWord(reviews.length)}`,
      note: 'В макете отзывы и оценки условные. Настоящие появятся после модерации клиники.',
      quotes: h.quotes.map((r) => {
        const doc = h.quoteDoc(r.doctorId);
        return { name: r.name, rating: r.rating, date: r.date, dateText: formatDate(r.date), text: r.text, doctor: doc ? { name: doc.name, href: doctorHref(doc.id) } : null };
      }),
    },
  };
  return new Response(JSON.stringify(data), { headers: { 'Content-Type': 'application/json' } });
};
