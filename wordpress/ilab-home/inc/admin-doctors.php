<?php
/**
 * Admin page «Специалисты»: the list of doctors, the form of one doctor (the card and the doctor's own page), and who sees the new pages.
 * The fields are drawn and cleaned by the functions of inc/admin.php.
 *
 * @package IlabHome
 */

defined( 'ABSPATH' ) || exit;

add_action(
	'admin_menu',
	static function () {
		add_menu_page( 'Специалисты', 'Специалисты', ILH_CAP, 'ilab-doctors', 'ilh_doctors_page', 'dashicons-groups', 3.02 );
	}
);

/** The fields of a doctor by sections of the form. */
function ilh_doctor_fields() {
	$seed = ilh_doctors_seed();
	return array(
		'Карточка и начало страницы' => array(
			ilh_f( 'name', 'ФИО' ),
			ilh_f( 'photo', 'Фото', 'img', array( 'help' => 'Портрет, от 540×600. Без фото будут инициалы.' ) ),
			ilh_f( 'specs', 'Специальности', 'lines', array( 'help' => 'По одной на строку. На карточке видна первая, поиск идёт по всем.' ) ),
			ilh_f( 'role', 'Должность полностью', 'text', array( 'help' => 'Например «К.м.н., врач-невролог». На странице не видна, по ней ищут врача и подбирают специальность в форме записи.' ) ),
			ilh_f(
				'degree',
				'Учёная степень',
				'select',
				array(
					'opts' => array(
						''    => 'Нет',
						'kmn' => 'Кандидат медицинских наук',
						'dmn' => 'Доктор медицинских наук',
					),
				)
			),
			ilh_f( 'since', 'Год окончания института', 'num', array( 'help' => 'От этого года считается стаж, каждый год он прибавляется сам. Если пусто, стаж не показывается.' ) ),
			ilh_f( 'price', 'Первичный приём, ₽', 'num', array( 'help' => '0 — «бесплатно». Если пусто, цену предложат уточнить у администратора.' ) ),
			ilh_f( 'kids', 'Принимает детей', 'check' ),
			ilh_f(
				'gender',
				'Пол',
				'select',
				array(
					'opts' => array(
						'f' => 'Женщина',
						'm' => 'Мужчина',
					),
					'help' => 'Для фильтра «Врач-женщина» / «Врач-мужчина».',
				)
			),
		),
		'График и место приёма'      => array(
			ilh_f( 'schedule', 'График приёма', 'lines', array( 'help' => 'По одной строке на каждые часы, например «пн, ср.: с 8-00 до 14-00». Дни, которых нет в графике, на странице отмечены как выходные.' ) ),
			ilh_f( 'addresses', 'Где принимает', 'checks', array( 'opts' => ilh_doctor_addresses(), 'help' => 'На карточке виден первый адрес из отмеченных.' ) ),
			ilh_f( 'departments', 'Отделения', 'checks', array( 'opts' => array_column( $seed['departments'], 'title', 'id' ), 'help' => 'Первое из отмеченных попадает в строку «Главная / Специалисты / …».' ) ),
			ilh_f( 'groups', 'Разделы каталога', 'checks', array( 'opts' => array_column( $seed['groups'], 'title', 'id' ) ) ),
		),
		'Онлайн-запись'              => array(
			ilh_f( 'widget', 'Код виджета записи', 'code', array( 'help' => 'Нужен, только если у этого врача код отличается от общего (вкладка «Подключение записи»). Когда он есть, на странице вместо примера времени стоит настоящий виджет. Сохранить код может только администратор сайта.' ) ),
			ilh_f( 'reserve', 'Ссылка на расписание врача', 'url', array( 'help' => 'Страница врача на lk.ilab-clinic.ru. Если пусто, кнопка ведёт на расписание всех врачей.' ) ),
		),
		'Страница врача'             => array(
			ilh_f( 'quote', 'Цитата', 'area', array( 'help' => 'Видна, если заполнен рассказ о враче.' ) ),
			ilh_f( 'bio', 'О враче', 'lines', array( 'help' => 'Каждая строка — отдельный абзац.' ) ),
			ilh_f( 'education', 'Образование и повышение квалификации', 'lines', array( 'help' => 'По одному пункту на строку.' ) ),
			ilh_f( 'accreditation', 'Сведения об аккредитации', 'lines', array( 'help' => 'По одному пункту на строку.' ) ),
			ilh_f(
				'reviews',
				'Отзывы',
				'list',
				array(
					'item'   => 'Отзыв',
					'title'  => 'name',
					'help'   => 'Средняя оценка и число отзывов на карточке считаются отсюда.',
					'shape'  => array( 'name' => '', 'date' => '', 'rating' => 5, 'text' => '' ),
					'fields' => array(
						ilh_f( 'name', 'Имя' ),
						ilh_f( 'date', 'Дата', 'date' ),
						ilh_f( 'rating', 'Оценка, 1–5', 'num' ),
						ilh_f( 'text', 'Текст', 'area' ),
					),
				)
			),
		),
	);
}

/** Address of an admin screen of this page. */
function ilh_doctors_url( $args = array() ) {
	return add_query_arg( array_merge( array( 'page' => 'ilab-doctors' ), $args ), admin_url( 'admin.php' ) );
}

add_action(
	'admin_post_ilab_doctors_save',
	static function () {
		if ( ! current_user_can( ILH_CAP ) ) {
			wp_die( 'Недостаточно прав.' );
		}
		check_admin_referer( 'ilab_doctors_save' );
		ilh_check_whole();
		if ( 'booking' === ( $_POST['tab'] ?? '' ) ) { // phpcs:ignore WordPress.Security.ValidatedSanitizedInput
			ilh_booking_save();
			wp_safe_redirect( ilh_doctors_url( array( 'tab' => 'booking', 'done' => 'saved' ) ) );
			exit;
		}
		if ( 'show' === ( $_POST['tab'] ?? '' ) ) { // phpcs:ignore WordPress.Security.ValidatedSanitizedInput
			ilh_save_who( array( 'doctors', 'doctor' ), array( 'demo' => 'demo' === ( $_POST['times'] ?? '' ) ) ); // phpcs:ignore WordPress.Security.ValidatedSanitizedInput
			wp_safe_redirect( ilh_doctors_url( array( 'tab' => 'show', 'done' => 'saved' ) ) );
			exit;
		}
		$id   = sanitize_key( $_POST['doctor'] ?? '' ); // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotValidated
		$what = sanitize_key( $_POST['do'] ?? 'save' );
		if ( 'remove' === $what || 'back' === $what ) {
			ilh_drop_doctor( $id, 'back' === $what );
			$args = 'back' === $what && ilh_doctor_seed( $id ) ? array( 'doctor' => $id, 'done' => 'back' ) : array( 'done' => 'removed' );
			wp_safe_redirect( ilh_doctors_url( $args ) );
			exit;
		}
		$doc = '' !== $id ? ilh_doctor( $id ) : array( 'id' => '' );
		if ( ! $doc ) {
			wp_die( 'Такого врача уже нет в списке. Возможно, его убрали с сайта в другой вкладке.', 'Не сохранено', array( 'back_link' => true ) );
		}
		$posted = ilh_posted();
		foreach ( array_merge( ...array_values( ilh_doctor_fields() ) ) as $f ) {
			$doc[ $f['key'] ] = ilh_clean( $f, $posted[ $f['key'] ] ?? null, $doc[ $f['key'] ] ?? null );
		}
		if ( '' === trim( (string) $doc['name'] ) ) {
			wp_die( 'Укажите ФИО врача: без него карточку не сохранить.', 'Не сохранено', array( 'back_link' => true ) );
		}
		$id = ilh_save_doctor( $doc );
		wp_safe_redirect( ilh_doctors_url( array( 'doctor' => $id, 'done' => 'saved' ) ) );
		exit;
	}
);

function ilh_doctors_page() {
	$id   = isset( $_GET['doctor'] ) ? sanitize_key( $_GET['doctor'] ) : ''; // phpcs:ignore WordPress.Security.NonceVerification
	$tab  = isset( $_GET['tab'] ) && in_array( $_GET['tab'], array( 'show', 'booking' ), true ) ? $_GET['tab'] : 'list'; // phpcs:ignore WordPress.Security.NonceVerification
	$done = isset( $_GET['done'] ) ? sanitize_key( $_GET['done'] ) : ''; // phpcs:ignore WordPress.Security.NonceVerification
	echo '<div class="wrap ilh-wrap">';
	if ( '' !== $id ) {
		ilh_doctor_form( $id, $done );
	} else {
		echo '<h1 class="wp-heading-inline">Специалисты</h1> <a href="' . esc_url( ilh_doctors_url( array( 'doctor' => 'new' ) ) ) . '" class="page-title-action">Добавить врача</a><hr class="wp-header-end">';
		if ( 'saved' === $done ) {
			ilh_notice( 'Сохранено.', home_url( '/' . ilh_pages()['doctors']['path'] ) );
		} elseif ( 'removed' === $done ) {
			ilh_notice( 'Врач убран с сайта.' );
		}
		ilh_tabs( 'ilab-doctors', array( 'list' => 'Врачи', 'booking' => 'Подключение записи', 'show' => 'Показ' ), $tab );
		$draw = array( 'show' => 'ilh_doctors_show', 'booking' => 'ilh_booking_tab', 'list' => 'ilh_doctors_table' );
		$draw[ $tab ]();
	}
	echo '</div>';
}

/** Start of a form of this page. */
function ilh_doctors_form_open( $hidden ) {
	echo '<form method="post" action="' . esc_url( admin_url( 'admin-post.php' ) ) . '" class="ilh-form">';
	wp_nonce_field( 'ilab_doctors_save' );
	echo '<input type="hidden" name="action" value="ilab_doctors_save">';
	foreach ( $hidden as $k => $v ) {
		printf( '<input type="hidden" name="%s" value="%s">', esc_attr( $k ), esc_attr( $v ) );
	}
}

/** The tab «Показ». */
function ilh_doctors_show() {
	$url  = home_url( '/' . ilh_pages()['doctors']['path'] );
	$demo = ! empty( ilh_settings()['demo'] );
	ilh_doctors_form_open( array( 'tab' => 'show' ) );
	echo '<p class="ilh-intro">Каталог открывается по адресу /specialisty.html, страницы врачей — по своим прежним адресам. Старые страницы остаются в разделе «Страницы»; если выключить плагин, они снова откроются.</p>';
	ilh_who_field( 'doctors', 'Кто видит новый каталог «Специалисты»' );
	ilh_who_field( 'doctor', 'Кто видит новые страницы врачей' );
	echo '<fieldset class="ilh-group"><legend>Время записи у врачей без кода виджета</legend>';
	printf( '<p><label><input type="radio" name="times" value="demo"%s> Показывать пример времени. Настоящего расписания в нём нет: время придумано по графику врача, на странице врача стоит пометка «для примера»</label></p>', checked( $demo, true, false ) );
	printf( '<p><label><input type="radio" name="times" value="phone"%s> Не показывать время: на странице врача будут телефон и ссылка на расписание, на карточках — только «Записаться»</label></p>', checked( $demo, false, false ) );
	echo '<p class="description">Перед открытием сайта пациентам выберите второй вариант или подключите запись на вкладке «Подключение записи».</p></fieldset>';
	ilh_open_buttons( $url );
	echo '<input type="hidden" name="ilh_end" value="1"><p class="submit ilh-submit"><button type="submit" class="button button-primary">Сохранить</button></p></form>';
}

/** The tab «Врачи»: every doctor with a link to the form. */
function ilh_doctors_table() {
	$saved = ilh_doctors_saved();
	$list  = ilh_doctors();
	uasort( $list, static fn( $a, $b ) => strcmp( str_replace( 'ё', 'е', mb_strtolower( $a['name'] ) ), str_replace( 'ё', 'е', mb_strtolower( $b['name'] ) ) ) );
	printf(
		'<p class="ilh-find"><label for="ilh-find">Найти врача</label> <input type="search" id="ilh-find" class="regular-text" data-ilh-find placeholder="Например, Аладышев или невролог" aria-describedby="ilh-find-n"> <span id="ilh-find-n" class="description" aria-live="polite">Всего: %d</span></p>',
		count( $list )
	);
	echo '<table class="widefat striped ilh-docs"><thead><tr><th scope="col">Врач</th><th scope="col">Специальность</th><th scope="col">Чего не хватает</th></tr></thead><tbody>';
	foreach ( $list as $id => $doc ) {
		$miss = array_keys( array_filter( array( 'фото' => ! $doc['photo'], 'графика' => ! ilh_week_of( $doc['schedule'] ), 'цены' => null === $doc['price'] ) ) );
		printf(
			'<tr data-ilh-find-in="%s"><td><a class="row-title" href="%s">%s</a>%s</td><td>%s</td><td>%s</td></tr>',
			esc_attr( $doc['name'] . ' ' . $doc['role'] . ' ' . implode( ' ', $doc['specs'] ) ),
			esc_url( ilh_doctors_url( array( 'doctor' => $id ) ) ),
			esc_html( $doc['name'] ),
			isset( $saved['docs'][ $id ] ) ? ' <span class="ilh-tag">есть правки</span>' : '',
			esc_html( $doc['specs'][0] ?? '' ),
			esc_html( implode( ', ', $miss ) )
		);
	}
	echo '</tbody></table>';
	$gone = array_filter( array_map( 'ilh_doctor_seed', $saved['removed'] ) );
	if ( $gone ) {
		echo '<h2>Убраны с сайта</h2><p class="description">Этих врачей нет в каталоге, а по их адресам открываются старые страницы, если они были.</p><ul class="ilh-gone">';
		foreach ( $gone as $doc ) {
			echo '<li>';
			ilh_doctors_form_open( array( 'doctor' => $doc['id'], 'do' => 'back', 'ilh_end' => '1' ) );
			echo esc_html( $doc['name'] ) . ' <button type="submit" class="button button-small" aria-label="' . esc_attr( 'Вернуть на сайт: ' . $doc['name'] ) . '">Вернуть на сайт</button></form></li>';
		}
		echo '</ul>';
	}
}

/** The form of one doctor; 'new' is an empty one. */
function ilh_doctor_form( $id, $done ) {
	$new = 'new' === $id;
	$doc = $new ? array( 'id' => '', 'gender' => 'f' ) : ilh_doctor( $id );
	echo '<p><a href="' . esc_url( ilh_doctors_url() ) . '">← Все врачи</a></p>';
	if ( ! $doc ) {
		echo '<h1>Врач не найден</h1><p>Такого врача нет в списке. Возможно, его убрали с сайта.</p>';
		return;
	}
	echo '<h1>' . esc_html( $new ? 'Новый врач' : $doc['name'] ) . '</h1><hr class="wp-header-end">';
	$url = $new ? '' : home_url( '/' . $id . '.html' );
	if ( 'saved' === $done || 'back' === $done ) {
		ilh_notice( 'back' === $done ? 'Данные врача возвращены к макету.' : 'Сохранено.', $url );
	}
	if ( ! $new ) {
		echo '<p class="ilh-intro">Страница врача: <a href="' . esc_url( $url ) . '" target="_blank">' . esc_html( $url ) . '</a></p>';
		$bad = array_filter( (array) $doc['schedule'], static fn( $line ) => ! preg_match( ILH_HOURS, trim( $line ) ) );
		if ( $bad ) {
			echo '<div class="notice notice-warning inline"><p>Эти строки графика сайт не понял и не покажет: «' . esc_html( implode( '», «', $bad ) ) . '». Запишите их так: «пн, ср.: с 8-00 до 14-00».</p></div>';
		}
	}
	ilh_doctors_form_open( array( 'doctor' => $doc['id'] ) );
	foreach ( ilh_doctor_fields() as $title => $fields ) {
		echo '<section class="ilh-part"><h2>' . esc_html( $title ) . '</h2>';
		foreach ( $fields as $f ) {
			ilh_field( $f, 'ilh[' . $f['key'] . ']', $doc[ $f['key'] ] ?? null );
		}
		echo '</section>';
	}
	echo '<input type="hidden" name="ilh_end" value="1"><p class="submit ilh-submit"><button type="submit" name="do" value="save" class="button button-primary">Сохранить</button>';
	if ( ! $new ) {
		if ( ilh_doctor_seed( $id ) && isset( ilh_doctors_saved()['docs'][ $id ] ) ) {
			echo ' <button type="submit" name="do" value="back" class="button" data-ilh-confirm="Вернуть данные этого врача к макету? Ваши правки пропадут.">Вернуть к макету</button>';
		}
		$ask = ilh_doctor_seed( $id ) ? 'Убрать врача с сайта? Его можно вернуть внизу списка врачей, но правки, сделанные здесь, пропадут.' : 'Удалить врача? Он добавлен вручную, поэтому вернуть его будет нельзя.';
		echo ' <button type="submit" name="do" value="remove" class="button button-link-delete" data-ilh-confirm="' . esc_attr( $ask ) . '">' . ( ilh_doctor_seed( $id ) ? 'Убрать с сайта' : 'Удалить врача' ) . '</button>';
	}
	echo '</p></form>';
}
