// Справочные данные сайта. Все адреса, телефоны, цены и ссылки взяты с текущего ilab-clinic.ru.

export const LEGACY = 'https://ilab-clinic.ru';
export const BOOKING_URL = 'https://lk.ilab-clinic.ru/reservation?step=doc&initial=doc&embedded=1';
export const RESULTS_URL = 'http://ilab-test.ru';
export const HOURS = 'Ежедневно 8:00–20:00';

export const branches = [
	{
		id: 'kazanskoe',
		short: 'Казанское шоссе',
		address: 'Казанское шоссе, 7 корп. 1',
		phone: '+78314205555',
		phoneLabel: '8 (831) 420-55-55',
		brand: 'ИмиджЛаб',
		note: ''
	},
	{
		id: 'kazanskoe9',
		short: 'Казанское шоссе, 9',
		address: 'Казанское шоссе, 9',
		phone: '+78314205555',
		phoneLabel: '8 (831) 420-55-55',
		brand: 'ИмиджЛаб'
	},
	{
		id: 'novaya',
		short: 'ул. Новая',
		address: 'ул. Новая, 28 (пл. Горького)',
		phone: '+78314206555',
		phoneLabel: '8 (831) 420-65-55',
		brand: 'ИмиджЛаб'
	},
	{
		id: 'varvarskaya',
		short: 'ул. Варварская',
		address: 'ул. Варварская, 13',
		phone: '+78312000033',
		phoneLabel: '8 (831) 200-00-33',
		brand: 'ИмиджЛаб'
	},
	{
		id: 'dolgopolova',
		short: 'ул. Долгополова',
		address: 'ул. Долгополова, 17/38',
		phone: '+78314205557',
		phoneLabel: '8 (831) 420-55-57',
		brand: 'ИмиджСтоматология',
		site: 'https://istom.ru'
	},
	{
		id: 'piskunova',
		short: 'ул. Пискунова',
		address: 'ул. Пискунова, 21/2',
		phone: '+78314205551',
		phoneLabel: '8 (831) 420-55-51',
		brand: 'ИмиджСтоматология',
		site: 'https://istom.ru'
	}
];

export const mapLink = (address) =>
	`https://yandex.ru/maps/?text=${encodeURIComponent('Нижний Новгород, ' + address)}`;

/** Группы направлений: используются в мега-меню, сетке на главной и в футере */
export const directionGroups = [
	{ id: 'diag', title: 'Диагностика', color: '#2f8fd0', tint: '#e8f3fc' },
	{ id: 'adult', title: 'Взрослым', color: '#13998f', tint: '#e3f5f2' },
	{ id: 'kids', title: 'Детям', color: '#e9762b', tint: '#fff0e5' },
	{ id: 'surgery', title: 'Хирургия', color: '#5464d1', tint: '#eceefc' },
	{ id: 'dental', title: 'Стоматология', color: '#22a06b', tint: '#e4f6ee' },
	{ id: 'beauty', title: 'Эстетика', color: '#c9507f', tint: '#fbe9f0' }
];

export const directions = [
	{ title: 'Диагностический центр', href: '/diagnosticheskoe-otdelenie.html', icon: 'scan', group: 'diag', text: 'МРТ 1,5 Тл, КТ, УЗИ' },
	{ title: 'Лаборатория', href: '/laboratornye-issledovaniya.html', icon: 'flask', group: 'diag', text: 'Клинико-диагностические анализы' },
	{ title: 'МРТ', href: '/magnitno-rezonansnaya-tomografiya.html', icon: 'layers', group: 'diag', text: 'Магнитно-резонансная томография' },
	{ title: 'КТ', href: '/kompyuternaya-tomografiya.html', icon: 'scanline', group: 'diag', text: 'Компьютерная томография' },
	{ title: 'Поликлиника', href: '/poliklinicheskoe-otdelenie.html', icon: 'stethoscope', group: 'adult', text: 'Терапевт и узкие специалисты' },
	{ title: 'Кардиология', href: '/tsentr-kardiologii.html', icon: 'heart', group: 'adult', text: 'Диагностика и лечение сердца' },
	{ title: 'Женское здоровье', href: '/woman.html', icon: 'venus', group: 'adult', text: 'Гинекология, ведение беременности, ЭКО' },
	{ title: 'Мужское здоровье', href: '/urologiya.html', icon: 'mars', group: 'adult', text: 'Урология и андрология' },
	{ title: 'ЛОР-отделение', href: '/lor-otdelenie.html', icon: 'ear', group: 'adult', text: 'Диагностика и лечение ЛОР-органов' },
	{ title: 'Флебология', href: '/flebologicheskoe-otdelenie.html', icon: 'droplet', group: 'adult', text: 'Лечение вен' },
	{ title: 'Физиотерапия', href: '/fizioterapiya.html', icon: 'waves', group: 'adult', text: 'Аппаратное лечение' },
	{ title: 'Спортивная медицина', href: '/tsentr-sportivnoj-meditsiny.html', icon: 'dumbbell', group: 'adult', text: 'Для спортсменов и активных' },
	{ title: 'Реабилитация', href: '/tsentr-reabilitatsii.html', icon: 'walking', group: 'adult', text: 'Восстановление после травм и операций' },
	{ title: 'Медицинские справки', href: '/meditsinskie-spravki.html', icon: 'file', group: 'adult', text: 'Справки и медкомиссии' },
	{ title: 'Детская клиника «ИмиджКроха»', href: '/imagekroha.html', icon: 'baby', group: 'kids', text: 'Педиатры и детские специалисты', accent: 'warm' },
	{ title: 'Центр хирургии', href: '/xirurgiya.html', icon: 'syringe', group: 'surgery', text: 'Хирургия одного дня, стационар' },
	{ title: 'Нейрохирургия', href: '/tsentr-nejrohirurgii.html', icon: 'brain', group: 'surgery', text: 'Позвоночник и нервная система' },
	{ title: 'Травматология и ортопедия', href: '/travmatologiya-i-ortopediya.html', icon: 'bone', group: 'surgery', text: 'Суставы, артроскопия, травмы' },
	{ title: 'Центр химиотерапии', href: '/tsentr-onkologii.html', icon: 'ribbon', group: 'surgery', text: 'Онкология и химиотерапия' },
	{ title: 'Стоматология и ЧЛХ', href: '/stomatologiya.html', icon: 'tooth', group: 'dental', text: 'Лечение, имплантация, хирургия' },
	{ title: 'Ортодонтия «ИмиджБрекетЛаб»', href: '/ortodonticheskaya-klinika.html', icon: 'smile', group: 'dental', text: 'Брекеты и элайнеры' },
	{ title: 'Пластическая хирургия', href: '/plasticheskaya-xirurgiya.html', icon: 'sparkles', group: 'beauty', text: 'Эстетическая хирургия' },
	{ title: 'Косметология', href: '/kosmetologiya.html', icon: 'flower', group: 'beauty', text: 'Аппаратная и инъекционная' }
];

/** Сайты-партнёры группы компаний (сейчас — вертикальные вкладки слева) */
export const partnerSites = [
	{ title: 'ИмиджСтоматология', href: 'https://istom.ru' },
	{ title: 'ИмиджКроха', href: 'https://ikroha.ru' },
	{ title: 'Галерея 32', href: 'https://dental-ilab.ru' },
	{ title: 'ИмиджЭКО', href: 'http://eko-ilab.ru' },
	{ title: 'ИмиджПластика', href: 'http://plastica-ilab.ru' },
	{ title: 'Эндоскопия', href: 'http://gastro-ilab.ru' }
];

/** Указатель «Услуги и заболевания от А до Я» — новая страница, старых адресов не меняет */
export const AZ_HREF = '/uslugi-a-ya.html';

export const mainNav = [
	{ title: 'Врачи', href: '/specialisty-poliklinicheskogo-otdeleniya.html' },
	{ title: 'Цены', href: '/ceny.html' },
	{ title: 'Акции', href: '/specialnye-predlogeniya.html' },
	{
		title: 'ОМС',
		href: '/eko-po-oms.html',
		children: [
			{ title: 'ЭКО по ОМС', href: '/eko-po-oms.html' },
			{ title: 'Томография по ОМС', href: '/kompyuternaya-tomografiya-po-oms.html' }
		]
	},
	{ title: 'Отзывы', href: '/reviews.html' },
	{ title: 'Контакты', href: '/kontakty.html' }
];

export const footerPatients = [
	{ title: 'Цены', href: '/ceny.html' },
	{ title: 'Акции', href: '/specialnye-predlogeniya.html' },
	{ title: 'Отзывы', href: '/reviews.html' },
	{ title: 'Услуги и заболевания А–Я', href: AZ_HREF },
	{ title: 'Полезная информация', href: '/patsientam.html' },
	{ title: 'Онлайн-консультация', href: '/online-consult.html' },
	{ title: 'Онлайн-оплата', href: '/oplata.html' },
	{ title: 'Медицинские справки', href: '/meditsinskie-spravki.html' }
];

export const footerAbout = [
	{ title: 'Новости', href: '/novosti.html' },
	{ title: 'Партнеры', href: '/partnery.html' },
	{ title: 'Лицензии', href: '/licenzii.html' },
	{ title: 'Конференц-зал', href: '/konferenc-zal.html' },
	{ title: 'Контакты', href: '/kontakty.html' },
	{ title: 'Политика конфиденциальности', href: '/policy.html' }
];

/** Быстрый подбор по жалобе — ведёт в существующие разделы */
export const symptoms = [
	{ label: 'Болит спина или шея', href: '/tsentr-nejrohirurgii.html', hint: 'Нейрохирург, МРТ позвоночника' },
	{ label: 'Боль в суставе, травма', href: '/travmatologiya-i-ortopediya.html', hint: 'Травматолог-ортопед' },
	{ label: 'Беременность и ЭКО', href: '/woman.html', hint: 'Женское здоровье' },
	{ label: 'Нужна справка', href: '/meditsinskie-spravki.html', hint: 'Справки и медкомиссии' },
	{ label: 'Болит сердце, давление', href: '/tsentr-kardiologii.html', hint: 'Кардиолог, ЭКГ, чек-ап' },
	{ label: 'Заложен нос, болит ухо', href: '/lor-otdelenie.html', hint: 'ЛОР-врач' },
	{ label: 'Ребёнок заболел', href: '/imagekroha.html', hint: 'Детская клиника' },
	{ label: 'Неровные зубы', href: '/ortodonticheskaya-klinika.html', hint: 'Ортодонт' }
];

export const popularQueries = [
	{ label: 'МРТ', href: '/magnitno-rezonansnaya-tomografiya.html' },
	{ label: 'Гинеколог', href: '/woman.html' },
	{ label: 'Справки', href: '/meditsinskie-spravki.html' },
	{ label: 'Анализы', href: '/laboratornye-issledovaniya.html' },
	{ label: 'Детский врач', href: '/imagekroha.html' }
];

/** Цены с главной текущего сайта */
export const featuredPrices = [
	{ dept: 'Поликлиника', title: 'Приём терапевта', price: '1 500', href: '/poliklinicheskoe-otdelenie.html' },
	{ dept: 'Стоматология', title: 'Ультразвуковая чистка зубов + Air Flow', price: '5 500', href: '/stomatologiya.html' },
	{ dept: 'Диагностика', title: 'МРТ 1,5 Тл головного мозга', price: '5 000', href: '/magnitno-rezonansnaya-tomografiya.html' }
];

/** Акции — со страницы «Специальные предложения» */
export const promos = [
	{ dept: 'Кардиология', title: 'Чек-ап «Забота о сердце»', price: '5 900 ₽', href: '/specialnye-predlogeniya.html', tone: 'blue' },
	{ dept: 'Диагностика', title: 'Комплексное обследование ЖКТ (ЭФГДС и КС)', price: '10 000 ₽', href: '/specialnye-predlogeniya.html', tone: 'mint' },
	{ dept: 'Женское здоровье', title: 'ЭКО под ключ', price: '120 000 ₽', note: 'Консультация репродуктолога по ЭКО по ОМС — бесплатно', href: 'https://eko-ilab.ru/eko-pod-klyuch.html', tone: 'peach' },
	{ dept: 'Поликлиника', title: 'Первичная консультация физиотерапевта', price: '1 500 ₽', href: '/specialnye-predlogeniya.html', tone: 'sky' }
];

export const advantages = [
	{ icon: 'award', title: 'Высококвалифицированные специалисты', text: 'Кандидаты медицинских наук и врачи высшей категории' },
	{ icon: 'scan', title: 'Оборудование экспертного класса', text: 'МРТ 1,5 Тл, КТ, цифровая диагностика' },
	{ icon: 'shield', title: 'Современный подход', text: 'Диагностика и лечение в одном месте' },
	{ icon: 'bed', title: 'Хирургия одного дня и стационар', text: 'Собственный операционный блок' }
];

/** МРТ и КТ — карточки с главной текущего сайта */
export const scans = {
	mrt: [
		{ id: 'head', title: 'МРТ головного мозга', text: 'Проводится при головных болях, головокружениях, объемных образованиях, когнитивных и дегенеративных нарушениях.', price: '5 000', time: '40 минут' },
		{ id: 'spine', title: 'МРТ позвоночника', sub: 'один отдел', text: 'Назначается при болях в спине или шее, подозрении на грыжи и протрузии.', price: '6 000', time: '40 минут' },
		{ id: 'vessels', title: 'МРТ сосудов', text: 'Проводится при подозрении на аневризмы, стенозы, тромбозы, а также для оценки кровотока при инсультах и атеросклерозе.', price: 'от 5 500', time: '60 минут' },
		{ id: 'abdomen', title: 'МРТ органов брюшной полости', text: 'Назначается при новообразованиях и объемных процессах, при неясном холестазе или панкреатите.', price: '7 500', time: '40 минут' },
		{ id: 'soft', title: 'МРТ мягких тканей', text: 'Проводится для выявления опухолей, кист, гематом, абсцессов и воспалительных изменений.', price: '6 000', time: '60 минут' },
		{ id: 'joints', title: 'МРТ суставов', text: 'Проводится при травмах, подозрении на разрывы связок, менисков, сухожилий. Для диагностики артритов, кист, опухолей.', price: '6 500', time: '40 минут' }
	],
	kt: [
		{ id: 'head', title: 'КТ головного мозга', text: 'Назначается при подозрении на инсульт, черепно-мозговые травмы, новообразования (опухоли).', price: '4 900', time: '20 минут' },
		{ id: 'vessels', title: 'КТ сосудов', text: '(КТ-ангиография) назначается при подозрении на атеросклеротическое поражение, тромбоз, аневризму или расслоение стенки сосуда.', price: 'от 14 500', time: '60 минут' },
		{ id: 'spine', title: 'КТ позвоночника', sub: 'один отдел', text: 'Назначается при травмах и переломах, подозрении на грыжи, стеноз позвоночного канала.', price: '4 900', time: '20 минут' },
		{ id: 'abdomen', title: 'КТ органов брюшной полости', text: 'Назначают при подозрении на заболевания печени, желчного пузыря, поджелудочной железы, селезенки, почек и кишечника.', price: '4 900', time: '20 минут' },
		{ id: 'soft', title: 'КТ мягких тканей', text: 'Проводится при объемных образованиях (кисты, абсцессы, опухоли), подозрении на инородные тела, воспалительные изменения.', price: '4 900', time: '20 минут' },
		{ id: 'bones', title: 'КТ костей', text: 'Назначается при травмах (сложных переломах), подозрении на костную патологию (остеомиелит, опухоли костей, метастазы).', price: '4 900', time: '20 минут' },
		{ id: 'joints', title: 'КТ суставов', text: 'Назначают при сложных внутрисуставных переломах, подозрении на артроз, дегенеративные изменения, наличии костных разрастаний (остеофитов).', price: '4 200', time: '20 минут' }
	]
};
