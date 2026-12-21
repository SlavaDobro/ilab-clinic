<?php
/**
 * Admin page «Новая главная»: who sees the page, and every block of it by tabs (inc/schema.php).
 *
 * @package IlabHome
 */

defined( 'ABSPATH' ) || exit;

const ILH_CAP = 'edit_pages';

add_action(
	'admin_menu',
	static function () {
		add_menu_page( 'Новая главная', 'Новая главная', ILH_CAP, 'ilab-home', 'ilh_admin_page', 'dashicons-admin-home', 3 );
	}
);

add_action(
	'admin_enqueue_scripts',
	static function ( $hook ) {
		if ( ! in_array( $hook, array( 'toplevel_page_ilab-home', 'toplevel_page_ilab-doctors' ), true ) ) {
			return;
		}
		wp_enqueue_media();
		wp_enqueue_style( 'ilab-home-admin', ILH_URL . 'admin/admin.css', array(), ILH_VERSION . '-' . filemtime( ILH_DIR . 'admin/admin.css' ) );
		wp_enqueue_script( 'ilab-home-admin', ILH_URL . 'admin/admin.js', array(), ILH_VERSION . '-' . filemtime( ILH_DIR . 'admin/admin.js' ), true );
	}
);

/* ---------- Paths into the content ---------- */

function ilh_get( $data, $path ) {
	foreach ( explode( '.', $path ) as $k ) {
		if ( ! is_array( $data ) || ! array_key_exists( $k, $data ) ) {
			return null;
		}
		$data = $data[ $k ];
	}
	return $data;
}

function ilh_set( &$data, $path, $value ) {
	$ref = &$data;
	foreach ( explode( '.', $path ) as $k ) {
		if ( ! isset( $ref[ $k ] ) || ! is_array( $ref[ $k ] ) ) {
			$ref[ $k ] = isset( $ref[ $k ] ) ? $ref[ $k ] : array();
		}
		$ref = &$ref[ $k ];
	}
	$ref = $value;
}

/** Input name for a path: ilh[booking][specs]. */
function ilh_name( $path ) {
	return 'ilh[' . implode( '][', explode( '.', $path ) ) . ']';
}

/**
 * The form's values as $_POST['ilh'] would hold them. admin.js sends them as one JSON field:
 * a long list (169 doctors) has more inputs than PHP's max_input_vars lets through, and PHP drops the rest without a word.
 */
function ilh_posted() {
	if ( isset( $_POST['ilh_json'] ) ) { // phpcs:ignore WordPress.Security.NonceVerification -- checked by the caller.
		$data = json_decode( wp_unslash( (string) $_POST['ilh_json'] ), true ); // phpcs:ignore WordPress.Security.ValidatedSanitizedInput,WordPress.Security.NonceVerification
		return is_array( $data ) ? wp_slash( $data ) : array();
	}
	return isset( $_POST['ilh'] ) && is_array( $_POST['ilh'] ) ? $_POST['ilh'] : array(); // phpcs:ignore WordPress.Security.ValidatedSanitizedInput,WordPress.Security.NonceVerification -- cleaned field by field in ilh_clean().
}

/** Stops a save when the form did not arrive whole (the last field of the form is missing): nothing is saved then. */
function ilh_check_whole() {
	if ( empty( $_POST['ilh_end'] ) ) { // phpcs:ignore WordPress.Security.NonceVerification -- checked by the caller.
		wp_die( 'Форма дошла до сервера не полностью, поэтому ничего не сохранено. Вернитесь назад и нажмите «Сохранить» ещё раз. Если ошибка повторится, проверьте, что в браузере включён JavaScript.', 'Не сохранено', array( 'back_link' => true ) );
	}
}

/* ---------- Form ---------- */

/** One field. $name is the input name, $value the stored value, $depth the nesting of lists (for row templates). */
function ilh_field( $f, $name, $value, $depth = 0 ) {
	$id   = 'ilh-' . md5( $name );
	$help = empty( $f['help'] ) ? '' : '<p class="description">' . esc_html( $f['help'] ) . '</p>';
	switch ( $f['type'] ) {
		case 'list':
			ilh_list( $f, $name, is_array( $value ) ? $value : array(), $depth );
			return;
		case 'rows':
			ilh_rows( $f, $name, is_array( $value ) ? $value : array(), $depth );
			return;
		case 'checks':
			// Several of the options: the first hidden value keeps the list in the form when every box is clear.
			echo '<fieldset class="ilh-field ilh-checks"><legend>' . esc_html( $f['label'] ) . '</legend>';
			printf( '<input type="hidden" name="%s[]" value="">', esc_attr( $name ) );
			foreach ( $f['opts'] as $k => $label ) {
				printf( '<label><input type="checkbox" name="%s[]" value="%s"%s> %s</label>', esc_attr( $name ), esc_attr( $k ), checked( in_array( (string) $k, array_map( 'strval', (array) $value ), true ), true, false ), esc_html( $label ) );
			}
			echo $help . '</fieldset>'; // phpcs:ignore WordPress.Security.EscapeOutput
			return;
		case 'group':
			echo '<fieldset class="ilh-group"><legend>' . esc_html( $f['label'] ) . '</legend>';
			foreach ( $f['fields'] as $sub ) {
				ilh_field( $sub, $name . '[' . $sub['key'] . ']', is_array( $value ) ? ( $value[ $sub['key'] ] ?? null ) : null, $depth );
			}
			echo $help . '</fieldset>'; // phpcs:ignore WordPress.Security.EscapeOutput
			return;
	}
	echo '<div class="ilh-field ilh-field--' . esc_attr( $f['type'] ) . '">';
	if ( 'check' === $f['type'] ) {
		printf( '<label><input type="hidden" name="%1$s" value="0"><input type="checkbox" name="%1$s" value="1"%2$s> %3$s</label>', esc_attr( $name ), checked( ! empty( $value ), true, false ), esc_html( $f['label'] ) );
		echo $help . '</div>'; // phpcs:ignore WordPress.Security.EscapeOutput
		return;
	}
	printf( '<label for="%s">%s</label>', esc_attr( $id ), esc_html( $f['label'] ) );
	switch ( $f['type'] ) {
		case 'area':
		case 'code':
			printf( '<textarea id="%s" name="%s" rows="%d"%s>%s</textarea>', esc_attr( $id ), esc_attr( $name ), 'code' === $f['type'] ? 6 : 3, 'code' === $f['type'] ? ' class="code" spellcheck="false"' : '', esc_textarea( (string) $value ) );
			break;
		case 'lines':
			printf( '<textarea id="%s" name="%s" rows="%d">%s</textarea>', esc_attr( $id ), esc_attr( $name ), max( 3, min( 12, count( (array) $value ) + 1 ) ), esc_textarea( implode( "\n", (array) $value ) ) );
			break;
		case 'select':
			printf( '<select id="%s" name="%s">', esc_attr( $id ), esc_attr( $name ) );
			foreach ( $f['opts'] as $k => $label ) {
				printf( '<option value="%s"%s>%s</option>', esc_attr( $k ), selected( (string) $value, (string) $k, false ), esc_html( $label ) );
			}
			echo '</select>';
			break;
		case 'img':
			$url = ilh_media_url( (string) $value );
			printf(
				'<span class="ilh-img"><img src="%s" alt=""%s><input type="text" id="%s" name="%s" value="%s" class="regular-text"><button type="button" class="button" data-ilh-pick>Выбрать в медиатеке</button></span>',
				esc_url( $url ),
				'' === $url ? ' hidden' : '',
				esc_attr( $id ),
				esc_attr( $name ),
				esc_attr( (string) $value )
			);
			if ( '' === $help && 0 === strpos( (string) $value, '@media/' ) ) {
				$help = '<p class="description">Картинка из макета. Чтобы заменить, выберите другую в медиатеке.</p>';
			} elseif ( 0 === strpos( (string) $value, '@media/' ) ) {
				$help = substr( $help, 0, -4 ) . ' Сейчас стоит картинка из макета.</p>';
			}
			break;
		case 'num':
			printf( '<input type="text" inputmode="decimal" id="%s" name="%s" value="%s" class="small-text">', esc_attr( $id ), esc_attr( $name ), esc_attr( null === $value ? '' : str_replace( '.', ',', (string) $value ) ) );
			break;
		case 'date':
			printf( '<input type="date" id="%s" name="%s" value="%s">', esc_attr( $id ), esc_attr( $name ), esc_attr( (string) $value ) );
			break;
		default:
			printf( '<input type="text" id="%s" name="%s" value="%s" class="large-text"%s>', esc_attr( $id ), esc_attr( $name ), esc_attr( (string) $value ), 'url' === $f['type'] ? ' placeholder="/specialisty.html"' : '' );
	}
	echo $help . '</div>'; // phpcs:ignore WordPress.Security.EscapeOutput
}

/** A row of a list: collapsible, with the item's other values kept in __json. */
function ilh_row( $f, $name, $item, $depth, $open = false ) {
	$label = trim( (string) ( $item[ $f['title'] ] ?? '' ) );
	echo '<details class="ilh-row"' . ( $open ? ' open' : '' ) . '><summary><span class="ilh-row__t">' . esc_html( '' !== $label ? $label : $f['item'] ) . '</span>';
	if ( empty( $f['fixed'] ) ) {
		echo '<span class="ilh-row__a"><button type="button" class="button-link" data-ilh-up aria-label="Выше">↑</button><button type="button" class="button-link" data-ilh-down aria-label="Ниже">↓</button><button type="button" class="button-link button-link-delete" data-ilh-remove>Удалить</button></span>';
	}
	echo '</summary><div class="ilh-row__body">';
	printf( '<input type="hidden" name="%s[__json]" value="%s">', esc_attr( $name ), esc_attr( (string) wp_json_encode( $item, JSON_UNESCAPED_UNICODE ) ) );
	foreach ( $f['fields'] as $sub ) {
		ilh_field( $sub, $name . '[' . $sub['key'] . ']', $item[ $sub['key'] ] ?? null, $depth + 1 );
	}
	echo '</div></details>';
}

/** Repeated objects, with a template for new rows. The first stored item gives a new row its other values. */
function ilh_list( $f, $name, $items, $depth ) {
	echo '<div class="ilh-list" data-depth="' . (int) $depth . '"><h3>' . esc_html( $f['label'] ) . '</h3>';
	if ( ! empty( $f['help'] ) ) {
		echo '<p class="description">' . esc_html( $f['help'] ) . '</p>';
	}
	echo '<div class="ilh-rows">';
	foreach ( array_values( $items ) as $i => $item ) {
		ilh_row( $f, $name . '[' . $i . ']', is_array( $item ) ? $item : array(), $depth );
	}
	echo '</div>';
	if ( empty( $f['fixed'] ) ) {
		$shape = $f['shape'] ?? array();
		foreach ( isset( $f['shape'] ) ? array() : (array) ( $items[0] ?? array() ) as $k => $v ) {
			$shape[ $k ] = is_array( $v ) ? ( array_is_list( $v ) ? array() : $v ) : ( is_bool( $v ) ? false : ( is_numeric( $v ) ? null : '' ) );
		}
		echo '<template>';
		ilh_row( $f, $name . '[__N' . $depth . '__]', $shape, $depth, true );
		echo '</template><button type="button" class="button" data-ilh-add>Добавить: ' . esc_html( mb_strtolower( $f['item'] ) ) . '</button>';
	}
	echo '</div>';
}

/** Repeated tuples: a small table. */
function ilh_rows( $f, $name, $rows, $depth ) {
	$cols = $f['cols'];
	echo '<div class="ilh-list ilh-table" data-depth="' . (int) $depth . '"><h3>' . esc_html( $f['label'] ) . '</h3><div class="ilh-rows">';
	$line = static function ( $n, $row ) use ( $cols ) {
		echo '<div class="ilh-tr">';
		foreach ( $cols as $c => $label ) {
			printf( '<input type="text" name="%s[%d]" value="%s" aria-label="%s">', esc_attr( $n ), (int) $c, esc_attr( (string) ( $row[ $c ] ?? '' ) ), esc_attr( $label ) );
		}
		echo '<button type="button" class="button-link button-link-delete" data-ilh-remove-tr aria-label="Удалить строку">×</button></div>';
	};
	echo '<div class="ilh-tr ilh-th">';
	foreach ( $cols as $label ) {
		echo '<span>' . esc_html( $label ) . '</span>';
	}
	echo '</div>';
	foreach ( array_values( $rows ) as $i => $row ) {
		$line( $name . '[' . $i . ']', (array) $row );
	}
	echo '</div><template>';
	$line( $name . '[__N' . $depth . '__]', array() );
	echo '</template><button type="button" class="button" data-ilh-add>Добавить строку</button></div>';
}

/* ---------- Saving ---------- */

/** A value as posted, cleaned by its field type. $old is the stored value. */
function ilh_clean( $f, $posted, $old ) {
	switch ( $f['type'] ) {
		case 'list':
			$out = array();
			foreach ( is_array( $posted ) ? $posted : array() as $row ) {
				if ( ! is_array( $row ) ) {
					continue;
				}
				$base = json_decode( wp_unslash( (string) ( $row['__json'] ?? '' ) ), true );
				$item = is_array( $base ) ? $base : array();
				foreach ( $f['fields'] as $sub ) {
					$item[ $sub['key'] ] = ilh_clean( $sub, $row[ $sub['key'] ] ?? null, $item[ $sub['key'] ] ?? null );
				}
				$out[] = $item;
			}
			return $out;
		case 'rows':
			$out = array();
			foreach ( is_array( $posted ) ? $posted : array() as $row ) {
				$row = array_map( static fn( $v ) => sanitize_text_field( wp_unslash( (string) $v ) ), array_values( (array) $row ) );
				if ( implode( '', $row ) !== '' ) {
					$out[] = $row;
				}
			}
			return $out;
		case 'checks':
			// Ticked options; those that were there before keep their order (a doctor's first address is the one the card shows).
			$on  = array_intersect( array_map( static fn( $v ) => wp_unslash( (string) $v ), (array) $posted ), array_map( 'strval', array_keys( $f['opts'] ) ) );
			$old = array_intersect( array_map( 'strval', (array) $old ), $on );
			return array_values( array_unique( array_merge( $old, $on ) ) );
		case 'group':
			$out = is_array( $old ) ? $old : array();
			foreach ( $f['fields'] as $sub ) {
				$out[ $sub['key'] ] = ilh_clean( $sub, is_array( $posted ) ? ( $posted[ $sub['key'] ] ?? null ) : null, $out[ $sub['key'] ] ?? null );
			}
			return $out;
	}
	$v = wp_unslash( (string) $posted );
	switch ( $f['type'] ) {
		case 'area':
			return sanitize_textarea_field( $v );
		case 'code':
			return current_user_can( 'unfiltered_html' ) ? trim( $v ) : (string) $old;
		case 'lines':
			return array_values( array_filter( array_map( 'sanitize_text_field', preg_split( '/\R/u', $v ) ), 'strlen' ) );
		case 'check':
			return '1' === $v;
		case 'select':
			return array_key_exists( $v, $f['opts'] ) ? $v : (string) array_key_first( $f['opts'] );
		case 'num':
			$v = str_replace( array( ',', ' ', "\u{00A0}" ), array( '.', '', '' ), trim( $v ) );
			return '' === $v || ! is_numeric( $v ) ? null : $v + 0;
		case 'date':
			return preg_match( '/^\d{4}-\d{2}-\d{2}$/', $v ) ? $v : '';
		case 'img':
			$v = trim( $v );
			return 0 === strpos( $v, '@media/' ) ? sanitize_text_field( $v ) : esc_url_raw( $v );
		case 'url':
			$v = trim( $v );
			// A link inside the site keeps its %-encoded letters (?spec=%D0%9E…): sanitize_text_field() would cut them out.
			return '' === $v || '#' === $v[0] || '/' === $v[0] || '?' === $v[0] ? preg_replace( '/[\x00-\x20<>"\'`\\\\]/', '', $v ) : esc_url_raw( $v );
		default:
			return 'icon' === $f['key'] && preg_match( '/^[MmLlHhVvCcSsQqTtAaZz0-9.,\s-]*$/', $v ) ? trim( $v ) : sanitize_text_field( $v );
	}
}

add_action(
	'admin_post_ilab_home_save',
	static function () {
		if ( ! current_user_can( ILH_CAP ) ) {
			wp_die( 'Недостаточно прав.' );
		}
		check_admin_referer( 'ilab_home_save' );
		ilh_check_whole();
		$tab    = sanitize_key( $_POST['tab'] ?? '' ); // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotValidated
		$schema = ilh_schema();
		$note   = 'saved';
		if ( 'show' === $tab ) {
			$mode = sanitize_key( $_POST['mode'] ?? '' ); // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotValidated
			update_option( 'ilab_home_settings', array_merge( ilh_settings(), array( 'mode' => 'all' === $mode ? 'all' : 'editors' ) ) );
		} elseif ( isset( $schema[ $tab ] ) ) {
			$data   = ilh_content();
			$posted = ilh_posted();
			$reset  = ! empty( $_POST['reset'] );
			foreach ( $schema[ $tab ]['fields'] as $f ) {
				$value = $reset ? ilh_get( ilh_seed(), $f['key'] ) : ilh_clean( $f, ilh_get( $posted, $f['key'] ), ilh_get( $data, $f['key'] ) );
				ilh_set( $data, $f['key'], $value );
			}
			update_option( 'ilab_home_content', ilh_derive( $data ), false );
			$note = $reset ? 'reset' : 'saved';
		}
		wp_safe_redirect( add_query_arg( array( 'page' => 'ilab-home', 'tab' => $tab, 'done' => $note ), admin_url( 'admin.php' ) ) );
		exit;
	}
);

/* ---------- Page ---------- */

function ilh_admin_page() {
	$schema = ilh_schema();
	$tabs   = array_merge( array( 'show' => array( 'title' => 'Показ' ) ), $schema );
	$tab    = isset( $_GET['tab'] ) ? sanitize_key( $_GET['tab'] ) : 'show'; // phpcs:ignore WordPress.Security.NonceVerification
	$tab    = isset( $tabs[ $tab ] ) ? $tab : 'show';
	$done   = isset( $_GET['done'] ) ? sanitize_key( $_GET['done'] ) : ''; // phpcs:ignore WordPress.Security.NonceVerification
	$mode   = ilh_settings()['mode'];
	echo '<div class="wrap ilh-wrap"><h1>Новая главная</h1>';
	if ( 'saved' === $done ) {
		echo '<div class="notice notice-success is-dismissible"><p>Сохранено. <a href="' . esc_url( home_url( '/' ) ) . '" target="_blank">Открыть главную</a></p></div>';
	} elseif ( 'reset' === $done ) {
		echo '<div class="notice notice-success is-dismissible"><p>Раздел возвращён к макету.</p></div>';
	}
	echo '<nav class="nav-tab-wrapper">';
	foreach ( $tabs as $key => $t ) {
		printf( '<a href="%s" class="nav-tab%s">%s</a>', esc_url( add_query_arg( array( 'page' => 'ilab-home', 'tab' => $key ), admin_url( 'admin.php' ) ) ), $key === $tab ? ' nav-tab-active' : '', esc_html( $t['title'] ) );
	}
	echo '</nav><form method="post" action="' . esc_url( admin_url( 'admin-post.php' ) ) . '" class="ilh-form">';
	wp_nonce_field( 'ilab_home_save' );
	echo '<input type="hidden" name="action" value="ilab_home_save"><input type="hidden" name="tab" value="' . esc_attr( $tab ) . '">';
	if ( 'show' === $tab ) {
		echo '<p>Новая главная заменяет только главную страницу. Остальные страницы, тема и формы записи не меняются. Если выключить плагин, вернётся старая главная.</p>';
		echo '<fieldset class="ilh-group"><legend>Кто видит новую главную</legend>';
		printf( '<label><input type="radio" name="mode" value="editors"%s> Только сотрудники, вошедшие в админку (для проверки)</label><br>', checked( 'editors', $mode, false ) );
		printf( '<label><input type="radio" name="mode" value="all"%s> Все посетители</label>', checked( 'all', $mode, false ) );
		echo '</fieldset>';
		printf( '<p><a class="button" href="%s" target="_blank">Открыть новую главную</a> <a class="button" href="%s" target="_blank">Открыть старую главную</a></p>', esc_url( home_url( '/' ) ), esc_url( add_query_arg( 'ilab_home', 'old', home_url( '/' ) ) ) );
		echo '<p class="description">Старую главную по второй кнопке видят только сотрудники, пока новая включена.</p>';
	} else {
		$data = ilh_content();
		if ( ! empty( $schema[ $tab ]['intro'] ) ) {
			echo '<p class="ilh-intro">' . esc_html( $schema[ $tab ]['intro'] ) . '</p>';
		}
		foreach ( $schema[ $tab ]['fields'] as $f ) {
			ilh_field( $f, ilh_name( $f['key'] ), ilh_get( $data, $f['key'] ) );
		}
	}
	echo '<input type="hidden" name="ilh_end" value="1"><p class="submit ilh-submit"><button type="submit" class="button button-primary">Сохранить</button>';
	if ( 'show' !== $tab ) {
		echo ' <button type="submit" name="reset" value="1" class="button" data-ilh-confirm="Вернуть этот раздел к тексту и картинкам макета? Ваши правки в нём пропадут.">Вернуть раздел к макету</button>';
	}
	echo '</p></form></div>';
}
