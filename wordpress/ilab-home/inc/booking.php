<?php
/**
 * Online booking of another company (MedBI) on the new pages: one block for every doctor, one script for every page,
 * the codes of the doctors in their system. Set on the tab «Специалисты → Подключение записи» (inc/admin-booking.php).
 * The option ilab_booking keeps it apart from the content, so updates of the plugin and edits of a doctor do not touch it.
 * For code outside the plugin: the filters ilab_booking_html and ilab_home_keep_asset, window.ilabBooking, links with data-booking.
 *
 * @package IlabHome
 */

defined( 'ABSPATH' ) || exit;

/** The settings: who sees the booking ('editors' or 'all'), block, link, script (code with {{…}}), codes (text, a doctor per line), keep (parts of names). */
function ilh_booking_set() {
	$s = get_option( 'ilab_booking' );
	return array_merge( array( 'who' => 'editors', 'block' => '', 'link' => '', 'script' => '', 'codes' => '', 'keep' => array() ), is_array( $s ) ? $s : array() );
}

/** Whether this visitor gets the booking: everybody, or only the site's editors while it is being checked. */
function ilh_booking_shown() {
	return 'all' === ilh_booking_set()['who'] || current_user_can( 'edit_pages' );
}

/** Whether it replaces the sample times for this visitor: invented times next to real ones would mislead. */
function ilh_booking_on() {
	$s = ilh_booking_set();
	return ilh_booking_shown() && ( '' !== $s['block'] || '' !== $s['link'] );
}

/**
 * The list of codes as text: a doctor per line, columns split by «;» or a tab, the first is the doctor (page address or full name), the last the code.
 * Returns 'map' (doctor's id => code) and 'bad' (lines where the doctor is not found or named twice in the catalogue).
 */
function ilh_booking_codes( $text ) {
	$plain = static fn( $v ) => preg_replace( '/\s+/u', ' ', trim( str_replace( 'ё', 'е', mb_strtolower( $v ) ) ) );
	$docs  = ilh_doctors();
	$names = array();
	foreach ( $docs as $id => $doc ) {
		$names[ $plain( $doc['name'] ) ][] = $id;
	}
	$map = array();
	$bad = array();
	foreach ( preg_split( '/\R/u', (string) $text ) as $line ) {
		$cols = array_map( static fn( $v ) => trim( $v, " \t\"\u{FEFF}" ), preg_split( '/[;\t]/', $line ) );
		if ( '' === trim( $line ) ) {
			continue;
		}
		$who  = preg_replace( '/\.html.*$/', '', basename( $cols[0] ) );
		$same = $names[ $plain( $cols[0] ) ] ?? array();
		$id   = isset( $docs[ $who ] ) ? $who : ( 1 === count( $same ) ? $same[0] : '' );
		$code = count( $cols ) > 1 ? end( $cols ) : '';
		if ( '' === $id || ( '' !== $code && isset( $names[ $plain( $code ) ] ) ) ) {
			$bad[] = trim( $line );
		} elseif ( '' !== $code ) {
			$map[ $id ] = $code;
		}
	}
	return array( 'map' => $map, 'bad' => $bad );
}

/** What the booking knows of a doctor; dcode is the number in Инфоклиника, from the link to the doctor's schedule. */
function ilh_booking_doctor( $doc ) {
	static $map = null;
	$map = $map ?? ilh_booking_codes( ilh_booking_set()['codes'] )['map'];
	return array(
		'id'    => (string) $doc['id'],
		'name'  => (string) $doc['name'],
		'code'  => (string) ( $map[ $doc['id'] ] ?? '' ),
		'dcode' => preg_match( '/[?&]dcode=(\d+)/', (string) ( $doc['reserve'] ?? '' ), $m ) ? $m[1] : '',
		'url'   => home_url( '/' . $doc['id'] . '.html' ),
	);
}

/** Puts the doctor's values in place of {{code}} and others. Empty when the doctor lacks one of them: the booking has nothing to open then. */
function ilh_booking_fill( $text, $who, $escape ) {
	$whole = true;
	$out   = preg_replace_callback(
		'/\{\{\s*(id|name|code|dcode|url)\s*\}\}/',
		static function ( $m ) use ( $who, $escape, &$whole ) {
			$whole = $whole && '' !== $who[ $m[1] ];
			return $escape( $who[ $m[1] ] );
		},
		(string) $text
	);
	return $whole ? (string) $out : '';
}

/** The booking of a doctor's page: 'widget' is HTML in place of the times, 'reserve' the address of the button when there is no block. */
function ilh_booking_of( $doc ) {
	$s    = ilh_booking_set();
	$on   = ilh_booking_shown();
	$who  = ilh_booking_doctor( $doc );
	$html = trim( (string) ( $doc['widget'] ?? '' ) );
	if ( '' === $html && $on ) {
		$html = ilh_booking_fill( $s['block'], $who, 'esc_attr' );
	}
	$html = trim( (string) apply_filters( 'ilab_booking_html', do_shortcode( $html ), $who ) );
	$link = $on ? esc_url_raw( ilh_booking_fill( $s['link'], $who, 'rawurlencode' ) ) : '';
	return array(
		// A box of its own: a script that clears its parent does not touch the markup of the page.
		'widget'  => '' === $html ? '' : sprintf( '<div class="ilab-booking" data-doctor="%s" data-doctor-code="%s">%s</div>', esc_attr( $who['id'] ), esc_attr( $who['code'] ), $html ),
		'reserve' => '' !== $link ? $link : (string) ( $doc['reserve'] ?? '' ),
	);
}

/** Whether a style or script of another plugin stays on the new pages (the rest is switched off, see render.php). */
function ilh_keep_asset( $handle, $list ) {
	$src  = isset( $list->registered[ $handle ] ) ? (string) $list->registered[ $handle ]->src : '';
	$keep = ilh_booking_shown() && array_filter( ilh_booking_set()['keep'], static fn( $part ) => false !== stripos( $handle . ' ' . $src, $part ) );
	return (bool) apply_filters( 'ilab_home_keep_asset', $keep, $handle, $src );
}

/* The doctor of the page and the codes of all, for scripts: window.ilabBooking. */
add_action(
	'wp_head',
	static function () {
		$page = ilh_page();
		if ( ! $page || ! ilh_booking_shown() ) {
			return;
		}
		$data = array(
			'page'   => $page,
			'doctor' => 'doctor' === $page ? ilh_booking_doctor( ilh_doctor( ilh_requested_doctor() ) ) : null,
			'codes'  => (object) ilh_booking_codes( ilh_booking_set()['codes'] )['map'],
		);
		echo '<script>window.ilabBooking=' . wp_json_encode( $data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP ) . '</script>' . "\n";
	},
	1
);
