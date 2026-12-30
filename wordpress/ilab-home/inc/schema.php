<?php
/**
 * What can be edited on the pages, tab by tab. Keys are paths into the content (data/seed.json).
 * Field types: text, area, url, img, num, check, date, code, select (opts), checks (several of opts), lines (one value per line),
 * docs (doctors to show), group (fields of an object), list (repeated objects), rows (repeated tuples, cols), prices (rows of name and price),
 * pricelist (rows of name, price as typed and «акция», inc/prices.php).
 *
 * @package IlabHome
 */

defined( 'ABSPATH' ) || exit;

/** A field. */
function ilh_f( $key, $label, $type = 'text', $extra = array() ) {
	return array_merge( array( 'key' => $key, 'label' => $label, 'type' => $type ), $extra );
}

/** Links: a page of the site ("/specialisty.html"), an anchor ("#mri-ct") or an address. */
function ilh_link_fields( $suffix = '' ) {
	return array(
		ilh_f( 'cta' . $suffix, 'Текст главной кнопки' ),
		ilh_f( 'href' . $suffix, 'Ссылка главной кнопки', 'url' ),
		ilh_f( 'cta2' . $suffix, 'Текст второй кнопки', 'text', array( 'help' => 'Пусто, если вторая кнопка не нужна.' ) ),
		ilh_f( 'href2' . $suffix, 'Ссылка второй кнопки', 'url' ),
	);
}

/** The tabs of an admin page: 'home' is «Новая главная», 'scan' «МРТ и КТ». */
function ilh_schema( $section ) {
	return 'scan' === $section ? ilh_schema_scan() : ilh_schema_home();
}

function ilh_schema_home() {
	return array(
		'top'      => array(
			'title'  => 'Баннер',
			'intro'  => 'Слайды под историями. Слайды сменяются сами каждые 7 секунд, их можно остановить и листать вручную.',
			'fields' => array(
				ilh_f( 'intro.title', 'Заголовок для поиска (H1)', 'text', array( 'help' => 'На странице не виден: его читают поисковики и экранные дикторы.' ) ),
				ilh_f(
					'slides',
					'Слайды',
					'list',
					array(
						'item'   => 'Слайд',
						'title'  => 'tab',
						'fields' => array_merge(
							array(
								ilh_f( 'tab', 'Название на переключателе' ),
								ilh_f( 'kicker', 'Строка над заголовком', 'text', array( 'help' => 'Обычно название центра.' ) ),
								ilh_f( 'title', 'Заголовок' ),
								ilh_f( 'lines', 'Заголовок списком', 'lines', array( 'help' => 'Если заполнить, на слайде вместо заголовка будет список: по одной услуге на строку.' ) ),
								ilh_f( 'text', 'Текст', 'area' ),
								ilh_f( 'price', 'Цена', 'text', array( 'help' => 'Как показать: «5 500 ₽». Пусто, если цена не нужна.' ) ),
							),
							ilh_link_fields(),
							array(
								ilh_f( 'src', 'Фото для компьютера', 'img', array( 'help' => 'Горизонтальное, примерно 1536×1024. Справа должно быть свободное место под текст.' ) ),
								ilh_f( 'srcM', 'Фото для телефона', 'img', array( 'help' => 'Вертикальное, примерно 700×800.' ) ),
							)
						),
					)
				),
			),
		),
		'stories'  => array(
			'title'  => 'Истории',
			'intro'  => 'Кружки над баннером. По нажатию открывается просмотр на весь экран.',
			'fields' => array(
				ilh_f(
					'stories',
					'Истории',
					'list',
					array(
						'item'   => 'История',
						'title'  => 'title',
						'fields' => array(
							ilh_f( 'title', 'Подпись под кружком' ),
							ilh_f( 'cover', 'Картинка в кружке', 'img', array( 'help' => 'Квадратная, от 144×144.' ) ),
							ilh_f(
								'slides',
								'Слайды истории',
								'list',
								array(
									'item'   => 'Слайд',
									'title'  => 'title',
									'fields' => array_merge(
										array(
											ilh_f(
												'kind',
												'Вид слайда',
												'select',
												array(
													'opts' => array(
														'photo'  => 'Фото на весь слайд',
														'doctor' => 'Врач (портрет в рамке)',
														'prices' => 'Список цен',
													),
												)
											),
											ilh_f( 'img', 'Фото', 'img' ),
											ilh_f( 'pos', 'Точка фокуса фото', 'text', array( 'help' => 'Например «50% 30%»: какая часть фото важнее при обрезке. Можно оставить пустым.' ) ),
											ilh_f( 'title', 'Заголовок' ),
											ilh_f( 'text', 'Текст', 'area' ),
											ilh_f( 'facts', 'Факты (для врача)', 'rows', array( 'cols' => array( 'Название', 'Значение' ) ) ),
											ilh_f(
												'items',
												'Цены (для списка цен)',
												'list',
												array(
													'item'   => 'Строка',
													'title'  => 'name',
													'fields' => array(
														ilh_f( 'name', 'Услуга' ),
														ilh_f( 'price', 'Цена', 'text', array( 'help' => 'Как показать: «от 3 300 ₽».' ) ),
													),
												)
											),
										),
										ilh_link_fields()
									),
								)
							),
						),
					)
				),
			),
		),
		'booking'  => array(
			'title'  => 'Запись и быстрые ссылки',
			'intro'  => 'Форма «Запись на приём» рядом с баннером и четыре ссылки под ним. Форма ведёт в каталог врачей с выбранными фильтрами. Клиники в форме — главные адреса с вкладки «Контакты, шапка и подвал»; где какой врач принимает, форма берёт из раздела «Специалисты».',
			'fields' => array(
				ilh_f( 'booking.title', 'Заголовок формы' ),
				ilh_f( 'booking.specs', 'Специальности в списке', 'lines', array( 'help' => 'По одной на строку, как в каталоге врачей.' ) ),
				ilh_f( 'booking.reserveText', 'Кнопка онлайн-расписания', 'text', array( 'help' => 'Открывает расписание всех врачей на lk.ilab-clinic.ru. Пусто, если кнопка не нужна.' ) ),
				ilh_f(
					'quick',
					'Быстрые ссылки',
					'list',
					array(
						'item'   => 'Ссылка',
						'title'  => 't',
						'fields' => array(
							ilh_f( 't', 'Название' ),
							ilh_f( 's', 'Пояснение' ),
							ilh_f( 'href', 'Ссылка', 'url' ),
							ilh_f( 'icon', 'Значок (SVG path)', 'text', array( 'help' => 'Контур значка 24×24. Можно оставить как есть.' ) ),
						),
					)
				),
			),
		),
		'depts'    => array(
			'title'  => 'Отделения',
			'intro'  => 'Плитки отделений со значками. На телефоне сначала видны первые восемь, остальные открываются кнопкой.',
			'fields' => array(
				ilh_f(
					'depts',
					'Отделения',
					'list',
					array(
						'item'   => 'Отделение',
						'title'  => 'name',
						'fields' => array(
							ilh_f( 'name', 'Название' ),
							ilh_f( 'href', 'Страница отделения', 'url' ),
							ilh_f( 'icon', 'Значок', 'img', array( 'help' => 'Квадратный, с прозрачным фоном, от 144×144.' ) ),
						),
					)
				),
				ilh_f( 'deptsMore', 'Последняя плитка', 'text', array( 'help' => 'Ведёт на страницу «Отделения». Пусто, если плитка не нужна.' ) ),
			),
		),
		'doctors'  => array(
			'title'  => 'Врачи',
			'intro'  => 'Четыре карточки врачей на главной. ФИО, фото, стаж и цена берутся из раздела «Специалисты» и меняются там.',
			'fields' => array( ilh_f( 'homeDoctors', 'Кого показать', 'docs' ) ),
		),
		'cases'    => array(
			'title'  => 'До и после',
			'intro'  => 'Слайдер сравнения. На каждой картинке левая половина — «до», правая — «после».',
			'fields' => array(
				ilh_f(
					'cases',
					'Примеры',
					'list',
					array(
						'item'   => 'Пример',
						'title'  => 'title',
						'fields' => array(
							ilh_f( 'title', 'Название' ),
							ilh_f( 'src', 'Картинка', 'img', array( 'help' => '1200×750: «до» слева, «после» справа.' ) ),
							ilh_f( 'dept', 'Отделение' ),
							ilh_f( 'deptHref', 'Ссылка на отделение', 'url' ),
							ilh_f( 'bookHref', 'Ссылка «Записаться»', 'url' ),
						),
					)
				),
			),
		),
		'reviews'  => array(
			'title'  => 'Отзывы',
			'intro'  => 'Средняя оценка и три отзыва на главной. Среднюю оценку клиники видят и на карточках врачей, у которых ещё нет отзывов. Отзывы о врачах правятся в разделе «Специалисты».',
			'fields' => array(
				ilh_f( 'reviews.avg', 'Оценка клиники на Яндекс Картах', 'num', array( 'help' => 'Крупная цифра в блоке отзывов.' ) ),
				ilh_f( 'reviews.countText', 'Подпись под оценкой', 'text', array( 'help' => 'Например «2 933 оценки на Яндекс Картах».' ) ),
				ilh_f( 'reviews.note', 'Пометка под оценкой', 'area', array( 'help' => 'Пусто — пометки не будет.' ) ),
				ilh_f( 'reviews.site', 'Средняя оценка по отзывам на сайте', 'num', array( 'help' => 'Стоит у врачей без отзывов с подписью «рейтинг клиники».' ) ),
				ilh_f(
					'reviews.quotes',
					'Отзывы',
					'list',
					array(
						'item'   => 'Отзыв',
						'title'  => 'name',
						'fields' => array(
							ilh_f( 'name', 'Имя' ),
							ilh_f( 'rating', 'Оценка, 1–5', 'num' ),
							ilh_f( 'date', 'Дата', 'date' ),
							ilh_f( 'text', 'Текст', 'area' ),
							ilh_f(
								'doctor',
								'Врач',
								'group',
								array(
									'fields' => array(
										ilh_f( 'name', 'ФИО врача', 'text', array( 'help' => 'Пусто — без врача.' ) ),
										ilh_f( 'href', 'Страница врача', 'url' ),
									),
								)
							),
						),
					)
				),
			),
		),
		'contacts' => array(
			'title'  => 'Контакты, шапка и подвал',
			'intro'  => 'Телефон, адреса и ссылки в шапке и подвале всех новых страниц.',
			'fields' => array(
				ilh_f( 'phone', 'Телефон' ),
				ilh_f( 'hoursText', 'Часы работы под телефоном', 'text', array( 'help' => 'Сайт сам пишет «Открыто до 20:00» или «Откроемся в 8:00».' ) ),
				ilh_f(
					'addresses',
					'Адреса',
					'list',
					array(
						'item'   => 'Адрес',
						'title'  => 'title',
						'help'   => 'Главные адреса видны над шапкой, в блоке «Где мы находимся», в форме записи и в фильтре врачей. В подвале видны все адреса с телефоном.',
						'fields' => array(
							ilh_f( 'title', 'Адрес коротко' ),
							ilh_f( 'full', 'Адрес полностью', 'text', array( 'help' => 'Виден на странице «МРТ и КТ».' ) ),
							ilh_f( 'phone', 'Телефон' ),
							ilh_f( 'hours', 'Часы работы' ),
							ilh_f( 'note', 'Примечание' ),
							ilh_f( 'main', 'Главный адрес', 'check' ),
							ilh_f( 'dental', 'Стоматология', 'check', array( 'help' => 'В подвале такие адреса идут отдельной группой.' ) ),
						),
					)
				),
				ilh_f(
					'oms',
					'Меню «Услуги по ОМС»',
					'list',
					array(
						'item'   => 'Ссылка',
						'title'  => 'label',
						'help'   => 'Если убрать все ссылки, пункта в меню не будет.',
						'fields' => array( ilh_f( 'label', 'Название' ), ilh_f( 'href', 'Ссылка', 'url' ) ),
					)
				),
				ilh_f( 'footer.text', 'Текст под логотипом в подвале', 'area' ),
				ilh_f( 'footer.labTitle', 'Заголовок адресов клиник в подвале' ),
				ilh_f( 'footer.dentTitle', 'Заголовок адресов стоматологии в подвале' ),
				ilh_f(
					'footer.lists',
					'Списки ссылок в подвале',
					'list',
					array(
						'item'   => 'Список',
						'title'  => 'title',
						'fields' => array(
							ilh_f( 'title', 'Заголовок' ),
							ilh_f(
								'items',
								'Ссылки',
								'list',
								array(
									'item'   => 'Ссылка',
									'title'  => 'label',
									'fields' => array( ilh_f( 'label', 'Название' ), ilh_f( 'href', 'Ссылка', 'url' ) ),
								)
							),
						),
					)
				),
				ilh_f(
					'footer.depts',
					'Отделения в подвале',
					'list',
					array(
						'item'   => 'Ссылка',
						'title'  => 'label',
						'fields' => array( ilh_f( 'label', 'Название' ), ilh_f( 'href', 'Ссылка', 'url' ) ),
					)
				),
				ilh_f(
					'footer.sites',
					'Сайты наших клиник',
					'list',
					array(
						'item'   => 'Ссылка',
						'title'  => 'label',
						'fields' => array( ilh_f( 'label', 'Название' ), ilh_f( 'href', 'Ссылка', 'url' ) ),
					)
				),
				ilh_f(
					'socials',
					'Соцсети и мессенджеры в подвале',
					'list',
					array(
						'item'   => 'Ссылка',
						'title'  => 'label',
						'fields' => array( ilh_f( 'label', 'Название' ), ilh_f( 'href', 'Ссылка', 'url' ) ),
					)
				),
				ilh_f( 'legal.warn', 'Предупреждение в подвале' ),
				ilh_f( 'legal.org', 'Юридическая строка в подвале', 'area' ),
				ilh_f(
					'links',
					'Ссылки разделов',
					'group',
					array(
						'fields' => array(
							ilh_f( 'doctors', 'Специалисты', 'url' ),
							ilh_f( 'services', 'Отделения', 'url' ),
							ilh_f( 'prices', 'Услуги и цены', 'url' ),
							ilh_f( 'labs', 'Анализы', 'url' ),
							ilh_f( 'reviews', 'Отзывы', 'url' ),
							ilh_f( 'contacts', 'Контакты', 'url' ),
							ilh_f( 'scan', 'МРТ и КТ', 'url' ),
							ilh_f( 'offers', 'Акции', 'url' ),
							ilh_f( 'patients', 'Пациентам', 'url' ),
							ilh_f( 'results', 'Результаты анализов', 'url' ),
							ilh_f( 'reserve', 'Онлайн-расписание всех врачей', 'url' ),
							ilh_f( 'policy', 'Политика конфиденциальности', 'url' ),
						),
					)
				),
				ilh_f( 'footerCode', 'Код в конце страницы (онлайн-чат)', 'code', array( 'help' => 'Сейчас здесь чат Verbox со старого сайта. Счётчики добавляет не этот код, а плагины сайта: они продолжают работать.' ) ),
			),
		),
	);
}

function ilh_schema_scan() {
	return array(
		'model'   => array(
			'title'  => 'Заголовки и модель тела',
			'intro'  => 'Начало страницы. «МРТ от…» и «КТ от…» сайт считает сам по самым низким ценам зон.',
			'fields' => array(
				ilh_f( 'scan.name', 'Название страницы (H1)' ),
				ilh_f( 'scan.lead', 'Строка после цен' ),
				ilh_f( 'scan.metaTitle', 'Заголовок для поисковиков (title)' ),
				ilh_f( 'scan.metaDescription', 'Описание для поисковиков (description)', 'area' ),
				ilh_f( 'scan.title', 'Заголовок блока с моделью' ),
				ilh_f(
					'scan.zones',
					'Зоны модели тела',
					'list',
					array(
						'item'   => 'Зона',
						'title'  => 'title',
						'fixed'  => true,
						'fields' => array(
							ilh_f( 'title', 'Название' ),
							ilh_f( 'hint', 'Что входит' ),
							ilh_f( 'mriWhen', 'Когда назначают МРТ', 'area' ),
							ilh_f( 'ctWhen', 'Когда назначают КТ', 'area' ),
							ilh_f( 'mri', 'Исследования МРТ', 'prices' ),
							ilh_f( 'ct', 'Исследования КТ', 'prices' ),
						),
					)
				),
			),
		),
		'compare' => array(
			'title'  => 'МРТ или КТ',
			'intro'  => 'Таблица «Чем отличаются МРТ и КТ». Строку «Стоимость» сайт считает сам.',
			'fields' => array(
				ilh_f( 'compare.title', 'Заголовок' ),
				ilh_f( 'compare.rows', 'Строки таблицы', 'rows', array( 'cols' => array( 'Строка', 'МРТ', 'КТ' ) ) ),
			),
		),
		'uzi'     => array(
			'title'  => 'УЗИ',
			'intro'  => 'Поиск по исследованиям УЗИ. Цену «от» сайт считает сам.',
			'fields' => array(
				ilh_f( 'uzi.title', 'Заголовок' ),
				ilh_f( 'uzi.count', 'Сколько исследований', 'text', array( 'help' => 'Например «Более 30 видов исследований». Если пусто, сайт посчитает строки прайса УЗИ сам.' ) ),
				ilh_f( 'uzi.text', 'Что входит', 'text', array( 'help' => 'Продолжает фразу «… исследований:».' ) ),
				ilh_f( 'uzi.note', 'Примечание' ),
				ilh_f( 'uzi.button', 'Кнопка со звонком' ),
				ilh_f(
					'uzi.groups',
					'Группы исследований',
					'list',
					array(
						'item'   => 'Группа',
						'title'  => 'title',
						'fields' => array(
							ilh_f( 'title', 'Название' ),
							ilh_f( 'keys', 'Слова для поиска', 'text', array( 'help' => 'Через пробел: по этим словам поиск найдёт всю группу.' ) ),
							ilh_f( 'items', 'Исследования', 'prices' ),
						),
					)
				),
			),
		),
		'prices'  => array(
			'title'  => 'Все цены',
			'intro'  => 'Прайс на МРТ, КТ и рентген. Цены у модели тела и в группах УЗИ меняются отдельно, на своих вкладках.',
			'fields' => array(
				ilh_f( 'scanPrices.title', 'Заголовок' ),
				ilh_f( 'scanPrices.text', 'Текст', 'area' ),
				ilh_f( 'scanPrices.note', 'Примечание' ),
				ilh_f(
					'scanPrices.tables',
					'Разделы прайса',
					'list',
					array(
						'item'   => 'Раздел',
						'title'  => 'title',
						'fields' => array(
							ilh_f( 'title', 'Название' ),
							ilh_f( 'sub', 'Пояснение' ),
							ilh_f( 'rows', 'Исследования', 'prices' ),
						),
					)
				),
			),
		),
		'prep'    => array(
			'title'  => 'Подготовка',
			'intro'  => 'Карточки «Как подготовиться».',
			'fields' => array(
				ilh_f( 'prep.title', 'Заголовок' ),
				ilh_f( 'prep.text', 'Текст', 'area' ),
				ilh_f(
					'prep.cards',
					'Карточки',
					'list',
					array(
						'item'   => 'Карточка',
						'title'  => 'title',
						'fields' => array(
							ilh_f( 'title', 'Исследование' ),
							ilh_f( 'time', 'Сколько длится' ),
							ilh_f( 'items', 'Правила', 'lines', array( 'help' => 'По одному на строку.' ) ),
						),
					)
				),
				ilh_f( 'prep.say', 'Текст перед телефоном', 'area' ),
			),
		),
		'docs'    => array(
			'title'  => 'Врачи и адреса',
			'intro'  => 'Карточки врачей берутся из раздела «Специалисты», адреса — из раздела «Новая главная», вкладка «Контакты, шапка и подвал».',
			'fields' => array(
				ilh_f( 'scanDocs.title', 'Заголовок блока врачей' ),
				ilh_f( 'scanDocs.text', 'Текст', 'area' ),
				ilh_f( 'scanDocs.ids', 'Кого показать', 'docs' ),
				ilh_f( 'scanWhere.title', 'Заголовок блока адресов' ),
				ilh_f( 'scanWhere.text', 'Текст', 'area' ),
			),
		),
	);
}
