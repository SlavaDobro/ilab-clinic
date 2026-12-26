<?php
/**
 * Admin page «Цены»: the departments of «Услуги и цены», the form of one department's price list, and who sees the page.
 * The fields are drawn and cleaned by the functions of inc/admin.php.
 *
 * @package IlabHome
 */

defined( 'ABSPATH' ) || exit;

add_action(
	'admin_menu',
	static function () {
		add_menu_page( 'Цены', 'Цены', ILH_CAP, 'ilab-prices', 'ilh_prices_page', 'dashicons-money-alt', 3.04 );
	}
);

/** The fields of a department's form. */
function ilh_prices_fields() {
	return array(
		ilh_f( 'name', 'Название отделения на странице цен' ),
		ilh_f(
			'sections',
			'Разделы прайса',
			'list',
			array(
				'item'   => 'Раздел',
				'title'  => 'title',
				'help'   => 'Раздел без услуг не сохранится. Если убрать все услуги, на странице вместо цен будет телефон администратора.',
				'shape'  => array( 'title' => '', 'items' => array() ),
				'fields' => array(
					ilh_f( 'title', 'Название раздела' ),
					ilh_f( 'items', 'Услуги', 'pricelist', array( 'help' => 'Цену пишите так: «1 500», «от 1 500» или «бесплатно». Другой текст появится на сайте как есть. Строка без названия или цены не сохранится.' ) ),
				),
			)
		),
	);
}

/** Address of an admin screen of this page. */
function ilh_prices_url( $args = array() ) {
	return add_query_arg( array_merge( array( 'page' => 'ilab-prices' ), $args ), admin_url( 'admin.php' ) );
}

/** The page «Услуги и цены» on the site, with one department open. */
function ilh_prices_public( $id = '' ) {
	$url = home_url( '/' . ilh_pages()['prices']['path'] );
	return '' === $id ? $url : add_query_arg( 'dept', $id, $url );
}

add_action(
	'admin_post_ilab_prices_save',
	static function () {
		if ( ! current_user_can( ILH_CAP ) ) {
			wp_die( 'Недостаточно прав.' );
		}
		check_admin_referer( 'ilab_prices_save' );
		ilh_check_whole();
		if ( 'show' === ( $_POST['tab'] ?? '' ) ) { // phpcs:ignore WordPress.Security.ValidatedSanitizedInput
			ilh_save_who( array( 'prices' ) );
			wp_safe_redirect( ilh_prices_url( array( 'tab' => 'show', 'done' => 'saved' ) ) );
			exit;
		}
		$id   = sanitize_key( $_POST['dept'] ?? '' ); // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotValidated
		$dept = ilh_prices()[ $id ] ?? null;
		if ( ! $dept ) {
			wp_die( 'Такого отделения нет в прайсе.', 'Не сохранено', array( 'back_link' => true ) );
		}
		$reset = 'back' === ( $_POST['do'] ?? '' ); // phpcs:ignore WordPress.Security.ValidatedSanitizedInput
		$new   = null;
		if ( ! $reset ) {
			$posted = ilh_posted();
			foreach ( ilh_prices_fields() as $f ) {
				$new[ $f['key'] ] = ilh_clean( $f, $posted[ $f['key'] ] ?? null, $dept[ $f['key'] ] ?? null );
			}
		}
		ilh_save_prices( $id, $new );
		wp_safe_redirect( ilh_prices_url( array( 'dept' => $id, 'done' => $reset ? 'back' : 'saved' ) ) );
		exit;
	}
);

function ilh_prices_page() {
	$id   = isset( $_GET['dept'] ) ? sanitize_key( $_GET['dept'] ) : ''; // phpcs:ignore WordPress.Security.NonceVerification
	$tab  = isset( $_GET['tab'] ) && 'show' === $_GET['tab'] ? 'show' : 'list'; // phpcs:ignore WordPress.Security.NonceVerification
	$done = isset( $_GET['done'] ) ? sanitize_key( $_GET['done'] ) : ''; // phpcs:ignore WordPress.Security.NonceVerification
	echo '<div class="wrap ilh-wrap">';
	if ( '' !== $id ) {
		ilh_prices_form( $id, $done );
	} else {
		echo '<h1>Цены</h1><hr class="wp-header-end">';
		if ( 'saved' === $done ) {
			ilh_notice( 'Сохранено.', ilh_prices_public() );
		}
		ilh_tabs( 'ilab-prices', array( 'list' => 'Прайс', 'show' => 'Показ' ), $tab );
		'show' === $tab ? ilh_prices_show() : ilh_prices_table();
	}
	echo '</div>';
}

/** Start of a form of this page. */
function ilh_prices_form_open( $name, $value ) {
	echo '<form method="post" action="' . esc_url( admin_url( 'admin-post.php' ) ) . '" class="ilh-form">';
	wp_nonce_field( 'ilab_prices_save' );
	printf( '<input type="hidden" name="action" value="ilab_prices_save"><input type="hidden" name="%s" value="%s">', esc_attr( $name ), esc_attr( $value ) );
}

/** The tab «Показ». */
function ilh_prices_show() {
	ilh_prices_form_open( 'tab', 'show' );
	echo '<p class="ilh-intro">Новая страница «Услуги и цены» открывается по адресу /ceny.html вместо старой. Старая остаётся в разделе «Страницы»; если выключить плагин, она снова откроется.</p>';
	ilh_who_field( 'prices', 'Кто видит новую страницу' );
	ilh_open_buttons( ilh_prices_public() );
	echo '<input type="hidden" name="ilh_end" value="1"><p class="submit ilh-submit"><button type="submit" class="button button-primary">Сохранить</button></p></form>';
}

/** The tab «Прайс»: every department with a link to its price list. The search looks through the names of services too. */
function ilh_prices_table() {
	$saved = ilh_prices_saved();
	$list  = ilh_prices();
	echo '<p class="ilh-intro">Здесь цены страницы «Услуги и цены». Цены на странице «МРТ и КТ», в историях и баннерах на главной и цена приёма у врачей правятся в своих разделах.</p>';
	printf(
		'<p class="ilh-find"><label for="ilh-find">Найти отделение или услугу</label> <input type="search" id="ilh-find" class="regular-text" data-ilh-find placeholder="Например, УЗИ или брекеты" aria-describedby="ilh-find-n"> <span id="ilh-find-n" class="description" aria-live="polite">Всего: %d</span></p>',
		count( $list )
	);
	echo '<table class="widefat striped ilh-docs"><thead><tr><th scope="col">Отделение</th><th scope="col">Услуг</th><th scope="col">Самая низкая цена</th></tr></thead><tbody>';
	foreach ( $list as $id => $dept ) {
		$items = array_merge( array(), ...array_column( $dept['sections'], 'items' ) );
		$paid  = array_filter( array_column( $items, 'price' ) );
		printf(
			'<tr data-ilh-find-in="%s"><td><a class="row-title" href="%s">%s</a>%s</td><td>%s</td><td>%s</td></tr>',
			esc_attr( implode( ' ', array_merge( array( $dept['name'] ), array_column( $dept['sections'], 'title' ), array_column( $items, 'name' ) ) ) ),
			esc_url( ilh_prices_url( array( 'dept' => $id ) ) ),
			esc_html( $dept['name'] ),
			isset( $saved[ $id ] ) ? ' <span class="ilh-tag">есть правки</span>' : '',
			$items ? count( $items ) : 'нет цен',
			$paid ? esc_html( ilh_rub( min( $paid ) ) ) : ''
		);
	}
	echo '</tbody></table>';
}

/** The form of one department. */
function ilh_prices_form( $id, $done ) {
	$dept = ilh_prices()[ $id ] ?? null;
	echo '<p><a href="' . esc_url( ilh_prices_url() ) . '">← Все отделения</a></p>';
	if ( ! $dept ) {
		echo '<h1>Отделение не найдено</h1><p>Такого отделения нет в прайсе.</p>';
		return;
	}
	echo '<h1>Цены: ' . esc_html( $dept['name'] ) . '</h1><hr class="wp-header-end">';
	if ( $done ) {
		ilh_notice( 'back' === $done ? 'Цены отделения возвращены к макету.' : 'Сохранено.', ilh_prices_public( $id ) );
	}
	ilh_prices_form_open( 'dept', $id );
	foreach ( ilh_prices_fields() as $f ) {
		ilh_field( $f, 'ilh[' . $f['key'] . ']', $dept[ $f['key'] ] ?? null );
	}
	echo '<input type="hidden" name="ilh_end" value="1"><p class="submit ilh-submit"><button type="submit" name="do" value="save" class="button button-primary">Сохранить</button>';
	if ( isset( ilh_prices_saved()[ $id ] ) ) {
		echo ' <button type="submit" name="do" value="back" class="button" data-ilh-confirm="Вернуть цены этого отделения к макету? Ваши правки пропадут.">Вернуть к макету</button>';
	}
	echo '</p></form>';
}
