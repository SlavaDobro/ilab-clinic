<?php
/**
 * What can be edited on the home page, tab by tab. Keys are paths into the content (data/seed.json).
 * Field types: text, area, url, img, num, check, select (opts), lines (one value per line),
 * group (fields of an object), list (repeated objects), rows (repeated tuples, cols).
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

/** The tabs of the admin page. */
function ilh_schema() {
	return array(
		'top'      => array(
			'title'  => 'Баннер',
			'intro'  => 'Большой блок вверху страницы. Посетитель листает слайды сам, автопрокрутки нет. Заголовок первого слайда — главный заголовок страницы (H1).',
			'fields' => array(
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
								ilh_f( 'title', 'Заголовок' ),
								ilh_f( 'text', 'Текст', 'area' ),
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
			'intro'  => 'Кружки над баннером. По нажатию открывается просмотр: слайды листают сами посетители.',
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
			'intro'  => 'Форма «Запись на приём» рядом с баннером и четыре ссылки под ним. Форма ведёт в каталог врачей с выбранными фильтрами.',
			'fields' => array(
				ilh_f( 'booking.specs', 'Специальности в списке', 'lines', array( 'help' => 'По одной в строке, точно как в каталоге врачей.' ) ),
				ilh_f(
					'booking.addresses',
					'Клиники в списке',
					'list',
					array(
						'item'   => 'Клиника',
						'title'  => 'title',
						'fields' => array(
							ilh_f( 'id', 'Код клиники', 'text', array( 'help' => 'Как в каталоге врачей: kazanskoe, novaya…' ) ),
							ilh_f( 'title', 'Название' ),
						),
					)
				),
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
		'scan'     => array(
			'title'  => 'МРТ и КТ',
			'intro'  => 'Модель тела с зонами и таблица «Чем отличаются МРТ и КТ». Строку «Стоимость» в таблице сайт считает сам по самым низким ценам зон.',
			'fields' => array(
				ilh_f( 'scan.title', 'Заголовок блока' ),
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
							ilh_f(
								'mri',
								'Исследования МРТ',
								'list',
								array(
									'item'   => 'Исследование',
									'title'  => 'name',
									'fields' => array( ilh_f( 'name', 'Название' ), ilh_f( 'price', 'Цена, ₽', 'num' ) ),
								)
							),
							ilh_f(
								'ct',
								'Исследования КТ',
								'list',
								array(
									'item'   => 'Исследование',
									'title'  => 'name',
									'fields' => array( ilh_f( 'name', 'Название' ), ilh_f( 'price', 'Цена, ₽', 'num' ) ),
								)
							),
						),
					)
				),
				ilh_f( 'scan.moreHref', 'Ссылка «Подробнее»', 'url' ),
				ilh_f( 'scan.bookHref', 'Ссылка «Записаться»', 'url' ),
				ilh_f( 'compare.title', 'Заголовок таблицы' ),
				ilh_f( 'compare.text', 'Текст у таблицы', 'area' ),
				ilh_f( 'compare.rows', 'Строки таблицы', 'rows', array( 'cols' => array( 'Строка', 'МРТ', 'КТ' ) ) ),
			),
		),
		'depts'    => array(
			'title'  => 'Отделения',
			'intro'  => 'Плитки отделений со значками.',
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
			),
		),
		'doctors'  => array(
			'title'  => 'Врачи',
			'intro'  => 'Четыре карточки врачей на главной. Полный каталог — на странице «Специалисты».',
			'fields' => array(
				ilh_f( 'doctors.total', 'Сколько всего врачей (для ссылки «Все … врачей»)', 'num' ),
				ilh_f(
					'doctors.list',
					'Карточки',
					'list',
					array(
						'item'   => 'Врач',
						'title'  => 'name',
						'fields' => array(
							ilh_f( 'name', 'ФИО' ),
							ilh_f( 'href', 'Страница врача', 'url' ),
							ilh_f( 'photo', 'Фото', 'img', array( 'help' => 'Портрет 360×400 или больше в той же пропорции.' ) ),
							ilh_f( 'specs', 'Специальности', 'lines', array( 'help' => 'По одной в строке; первая видна на карточке.' ) ),
							ilh_f( 'since', 'Год начала стажа', 'num' ),
							ilh_f( 'price', 'Приём от, ₽', 'num', array( 'help' => 'Пусто — прочерк, 0 — «бесплатно».' ) ),
							ilh_f( 'addresses', 'Клиники (коды)', 'lines', array( 'help' => 'kazanskoe, novaya…; первая видна на карточке.' ) ),
							ilh_f( 'kids', 'Детский врач', 'check' ),
							ilh_f(
								'degree',
								'Учёная степень',
								'select',
								array(
									'opts' => array(
										''    => 'Нет',
										'kmn' => 'Кандидат наук',
										'dmn' => 'Доктор наук',
									),
								)
							),
							ilh_f(
								'rating',
								'Рейтинг',
								'group',
								array(
									'fields' => array(
										ilh_f( 'avg', 'Оценка (например 4,9)', 'num' ),
										ilh_f( 'count', 'Число отзывов', 'num' ),
									),
								)
							),
						),
					)
				),
			),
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
			'intro'  => 'Сейчас здесь условные отзывы из макета. Замените их настоящими, когда клиника их проверит, и уберите пометку.',
			'fields' => array(
				ilh_f( 'reviews.avg', 'Средняя оценка', 'num' ),
				ilh_f( 'reviews.countText', 'Подпись под оценкой', 'text', array( 'help' => 'Например «128 отзывов».' ) ),
				ilh_f( 'reviews.note', 'Пометка под оценкой', 'area', array( 'help' => 'Пусто — пометки не будет.' ) ),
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
			'intro'  => 'Телефон, адреса и ссылки в шапке, внизу страницы и в блоке «Где мы находимся».',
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
						'help'   => 'Адреса с часами работы видны в блоке «Где мы находимся» и над шапкой, с телефоном — в подвале.',
						'fields' => array(
							ilh_f( 'id', 'Код', 'text', array( 'help' => 'Для ссылки на страницу «Контакты»: kazanskoe, novaya…' ) ),
							ilh_f( 'title', 'Адрес' ),
							ilh_f( 'phone', 'Телефон' ),
							ilh_f( 'hours', 'Часы работы' ),
							ilh_f( 'note', 'Примечание' ),
						),
					)
				),
				ilh_f(
					'socials',
					'Мессенджеры в подвале',
					'list',
					array(
						'item'   => 'Мессенджер',
						'title'  => 'label',
						'help'   => 'Пока ссылок нет, раздел «Написать нам» не показывается.',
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
							ilh_f( 'online', 'Онлайн-консультация', 'url' ),
							ilh_f( 'licenses', 'Лицензии', 'url' ),
							ilh_f( 'policy', 'Политика конфиденциальности', 'url' ),
						),
					)
				),
				ilh_f( 'footerCode', 'Код в конце страницы (онлайн-чат)', 'code', array( 'help' => 'Сейчас здесь чат Verbox со старого сайта. Счётчики добавляет не этот код, а плагины сайта: они продолжают работать.' ) ),
			),
		),
	);
}
