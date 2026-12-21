<?php
/**
 * Admin page «Специалисты»: who sees the new page /specialisty.html, and the doctors' cards on it.
 * The form is built by the same functions as «Новая главная» (inc/admin.php).
 *
 * @package IlabHome
 */

defined( 'ABSPATH' ) || exit;

add_action(
	'admin_menu',
	static function () {
		add_menu_page( 'Специалисты', 'Специалисты', ILH_CAP, 'ilab-doctors', 'ilh_doctors_page', 'dashicons-groups', 4 );
	}
);

/** The fields of a doctor's card. */
function ilh_doctor_fields() {
	$seed   = ilh_doctors_seed();
	$groups = array_column( $seed['groups'], 'title', 'id' );
	$days   = array_combine( $seed['days'], $seed['days'] );
	return array(
		ilh_f( 'name', 'ФИО' ),
		ilh_f( 'photo', 'Фото', 'img', array( 'help' => 'Без фото на карточке будут инициалы.' ) ),
		ilh_f( 'specs', 'Специальности', 'lines', array( 'help' => 'По одной на строку. На карточке видна первая, поиск идёт по всем.' ) ),
		ilh_f( 'role', 'Должность полностью', 'text', array( 'help' => 'Как на странице врача, например «К.м.н., врач-невролог». По ней тоже ищут.' ) ),
		ilh_f( 'href', 'Страница врача', 'url', array( 'help' => 'Сюда ведёт карточка. Если у врача нет своей страницы, укажите страницу отделения.' ) ),
		ilh_f( 'groups', 'Разделы каталога', 'checks', array( 'opts' => $groups ) ),
		ilh_f( 'addresses', 'Где принимает', 'checks', array( 'opts' => ilh_doctor_addresses(), 'help' => 'На карточке виден первый адрес из отмеченных.' ) ),
		ilh_f( 'kids', 'Принимает детей', 'check' ),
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
		ilh_f( 'since', 'Год начала работы', 'num', array( 'help' => 'Стаж на карточке считается от этого года. Если пусто, вместо стажа прочерк.' ) ),
		ilh_f( 'price', 'Первичный приём, ₽', 'num', array( 'help' => 'Если пусто, вместо цены прочерк. 0 — «бесплатно».' ) ),
		ilh_f( 'day', 'Ближайший свободный день', 'select', array( 'opts' => $days ) ),
		ilh_f( 'times', 'Свободное время в этот день', 'lines', array( 'help' => 'По одному на строку, например 9:30. Если пусто, у карточки не будет кнопок со временем.' ) ),
		ilh_f(
			'rating',
			'Рейтинг',
			'group',
			array(
				'fields' => array(
					ilh_f( 'avg', 'Средняя оценка, от 1 до 5', 'num' ),
					ilh_f( 'count', 'Число отзывов', 'num' ),
				),
				'help'   => 'Если отзывов 0, на карточке будет «Отзывов пока нет».',
			)
		),
	);
}

/** The list field: every doctor, in the order of the admin page. */
function ilh_doctors_list_field() {
	return ilh_f(
		'list',
		'Врачи',
		'list',
		array(
			'item'   => 'Врач',
			'title'  => 'name',
			'fields' => ilh_doctor_fields(),
			// A new doctor starts empty, not as a copy of the first one.
			'shape'  => array(
				'name'      => '',
				'photo'     => '',
				'specs'     => array(),
				'role'      => '',
				'href'      => '',
				'groups'    => array(),
				'addresses' => array(),
				'kids'      => false,
				'degree'    => '',
				'gender'    => 'f',
				'since'     => null,
				'price'     => null,
				'day'       => '',
				'times'     => array(),
				'rating'    => array(
					'avg'   => '',
					'count' => null,
				),
			),
			'help'   => 'Порядок здесь не важен: на странице врачи идут по ближайшему свободному времени.',
		)
	);
}

add_action(
	'admin_post_ilab_doctors_save',
	static function () {
		if ( ! current_user_can( ILH_CAP ) ) {
			wp_die( 'Недостаточно прав.' );
		}
		check_admin_referer( 'ilab_doctors_save' );
		ilh_check_whole();
		$tab  = 'show' === ( $_POST['tab'] ?? '' ) ? 'show' : 'list'; // phpcs:ignore WordPress.Security.ValidatedSanitizedInput
		$note = 'saved';
		if ( 'show' === $tab ) {
			$who = sanitize_key( $_POST['who'] ?? '' ); // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotValidated
			update_option( 'ilab_home_settings', array_merge( ilh_settings(), array( 'doctors' => 'all' === $who ? 'all' : 'editors' ) ) );
		} elseif ( ! empty( $_POST['reset'] ) ) {
			delete_option( 'ilab_doctors' );
			$note = 'reset';
		} else {
			$posted = ilh_posted();
			$list   = ilh_clean( ilh_doctors_list_field(), $posted['list'] ?? array(), ilh_doctors() );
			$list   = array_values( array_filter( $list, static fn( $d ) => '' !== trim( (string) ( $d['name'] ?? '' ) ) ) );
			$list   = array_map( 'ilh_derive_doctor', $list );
			// Two cards with one id would share element ids and review links: the second gets a suffix.
			$seen = array();
			foreach ( $list as &$doc ) {
				$id = $doc['id'];
				for ( $n = 2; isset( $seen[ $doc['id'] ] ); $n++ ) {
					$doc['id'] = $id . '-' . $n;
				}
				$seen[ $doc['id'] ] = true;
			}
			unset( $doc );
			update_option( 'ilab_doctors', $list, false );
		}
		wp_safe_redirect( add_query_arg( array( 'page' => 'ilab-doctors', 'tab' => $tab, 'done' => $note ), admin_url( 'admin.php' ) ) );
		exit;
	}
);

function ilh_doctors_page() {
	$tabs = array(
		'list' => 'Врачи',
		'show' => 'Показ',
	);
	$tab  = isset( $_GET['tab'] ) && 'show' === $_GET['tab'] ? 'show' : 'list'; // phpcs:ignore WordPress.Security.NonceVerification
	$done = isset( $_GET['done'] ) ? sanitize_key( $_GET['done'] ) : ''; // phpcs:ignore WordPress.Security.NonceVerification
	$url  = home_url( '/' . ilh_pages()['doctors']['path'] );
	echo '<div class="wrap ilh-wrap"><h1>Специалисты</h1>';
	if ( 'saved' === $done ) {
		echo '<div class="notice notice-success is-dismissible"><p>Сохранено. <a href="' . esc_url( $url ) . '" target="_blank">Открыть страницу</a></p></div>';
	} elseif ( 'reset' === $done ) {
		echo '<div class="notice notice-success is-dismissible"><p>Список врачей возвращён к макету.</p></div>';
	}
	echo '<nav class="nav-tab-wrapper">';
	foreach ( $tabs as $key => $title ) {
		printf( '<a href="%s" class="nav-tab%s">%s</a>', esc_url( add_query_arg( array( 'page' => 'ilab-doctors', 'tab' => $key ), admin_url( 'admin.php' ) ) ), $key === $tab ? ' nav-tab-active' : '', esc_html( $title ) );
	}
	echo '</nav><form method="post" action="' . esc_url( admin_url( 'admin-post.php' ) ) . '" class="ilh-form">';
	wp_nonce_field( 'ilab_doctors_save' );
	echo '<input type="hidden" name="action" value="ilab_doctors_save"><input type="hidden" name="tab" value="' . esc_attr( $tab ) . '">';
	if ( 'show' === $tab ) {
		$who = ilh_settings()['doctors'];
		echo '<p>Новая страница «Специалисты» открывается по адресу <a href="' . esc_url( $url ) . '" target="_blank">' . esc_html( $url ) . '</a> вместо старой. Страницы врачей, отделения и формы записи не меняются. Если выключить плагин, вернётся старая страница.</p>';
		echo '<fieldset class="ilh-group"><legend>Кто видит новую страницу</legend>';
		printf( '<label><input type="radio" name="who" value="editors"%s> Только сотрудники, вошедшие в админку (для проверки)</label><br>', checked( 'editors', $who, false ) );
		printf( '<label><input type="radio" name="who" value="all"%s> Все посетители</label>', checked( 'all', $who, false ) );
		echo '</fieldset>';
		printf( '<p><a class="button" href="%s" target="_blank">Открыть новую страницу</a></p>', esc_url( $url ) );
	} else {
		$list = ilh_doctors();
		echo '<p class="ilh-intro">Карточки врачей на странице «Специалисты». Свободное время и рейтинг здесь условные, как в макете: к расписанию и отзывам клиники они пока не подключены.</p>';
		printf(
			'<p class="ilh-find"><label for="ilh-find">Найти врача</label> <input type="search" id="ilh-find" class="regular-text" data-ilh-find placeholder="Например, Аладышев или невролог" aria-describedby="ilh-find-n"> <span id="ilh-find-n" class="description" aria-live="polite">Всего: %d</span></p>',
			count( $list )
		);
		ilh_field( ilh_doctors_list_field(), 'ilh[list]', $list );
	}
	echo '<input type="hidden" name="ilh_end" value="1"><p class="submit ilh-submit"><button type="submit" class="button button-primary">Сохранить</button>';
	if ( 'show' !== $tab ) {
		echo ' <button type="submit" name="reset" value="1" class="button" data-ilh-confirm="Вернуть список врачей к макету? Все правки на этой вкладке пропадут.">Вернуть список к макету</button>';
	}
	echo '</p></form></div>';
}
