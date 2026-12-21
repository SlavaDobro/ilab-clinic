<?php
/**
 * Content of the home page: the seed from the Astro site (data/seed.json) until it is saved in the admin.
 *
 * @package IlabHome
 */

defined( 'ABSPATH' ) || exit;

/** The content as built from the site (wordpress/build.mjs). */
function ilh_seed() {
	static $seed = null;
	if ( null === $seed ) {
		$seed = json_decode( (string) file_get_contents( ILH_DIR . 'data/seed.json' ), true ); // phpcs:ignore WordPress.WP.AlternativeFunctions
		$seed = is_array( $seed ) ? $seed : array();
	}
	return $seed;
}

/** The content as edited in the admin; sections nobody saved yet come from the seed. */
function ilh_content() {
	$saved = get_option( 'ilab_home_content' );
	return is_array( $saved ) ? array_merge( ilh_seed(), $saved ) : ilh_seed();
}

/** Settings of the plugin itself: who sees each new page ('all' or 'editors'): mode is the home page, doctors is «Специалисты». */
function ilh_settings() {
	$s = get_option( 'ilab_home_settings' );
	return array_merge( array( 'mode' => 'editors', 'doctors' => 'editors' ), is_array( $s ) ? $s : array() );
}

/** Address of a stored picture: "@media/…" is a picture shipped with the plugin, anything else is a URL. */
function ilh_media_url( $value ) {
	$value = (string) $value;
	return 0 === strpos( $value, '@media/' ) ? ILH_URL . 'assets/media/' . substr( $value, 7 ) : $value;
}

/** The content with every picture as a URL, as the page and the browser part use it. */
function ilh_public( $data ) {
	array_walk_recursive(
		$data,
		static function ( &$v ) {
			if ( is_string( $v ) && 0 === strpos( $v, '@media/' ) ) {
				$v = ilh_media_url( $v );
			}
		}
	);
	return $data;
}

/* ---------- Values the page shows in a fixed format, recomputed after every save ---------- */

/** "5 500 ₽" with the same narrow spaces as the site (Intl ru-RU). */
function ilh_rub( $n ) {
	return number_format( (float) $n, 0, ',', "\u{00A0}" ) . "\u{00A0}₽";
}

/** "12 марта 2026" from 2026-03-12. */
function ilh_date_text( $iso ) {
	$months = array( 'января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря' );
	if ( ! preg_match( '/^(\d{4})-(\d{2})-(\d{2})$/', (string) $iso, $m ) ) {
		return (string) $iso;
	}
	return (int) $m[3] . ' ' . $months[ (int) $m[2] - 1 ] . ' ' . $m[1];
}

/** "отзыв / отзыва / отзывов". */
function ilh_plural( $n, $one, $few, $many ) {
	$m10  = $n % 10;
	$m100 = $n % 100;
	if ( 1 === $m10 && 11 !== $m100 ) {
		return $one;
	}
	return ( $m10 >= 2 && $m10 <= 4 && ( $m100 < 12 || $m100 > 14 ) ) ? $few : $many;
}

/** Fills the derived values of edited content: phone links, dates, ratings, the price row of the MRI/CT table. */
function ilh_derive( $d ) {
	if ( isset( $d['phone'] ) ) {
		$d['phoneHref'] = 'tel:' . preg_replace( '/[^+\d]/', '', $d['phone'] );
	}
	if ( isset( $d['reviews'] ) ) {
		$avg                     = (float) str_replace( ',', '.', (string) ( $d['reviews']['avg'] ?? 0 ) );
		$d['reviews']['avg']     = $avg;
		$d['reviews']['avgText'] = number_format( $avg, 1, ',', '' );
		foreach ( $d['reviews']['quotes'] as &$q ) {
			$q['rating']   = max( 1, min( 5, (int) ( $q['rating'] ?? 5 ) ) );
			$q['dateText'] = ilh_date_text( $q['date'] ?? '' );
			if ( isset( $q['doctor'] ) && '' === trim( (string) ( $q['doctor']['name'] ?? '' ) ) ) {
				$q['doctor'] = null;
			}
		}
		unset( $q );
	}
	if ( isset( $d['doctors']['list'] ) ) {
		foreach ( $d['doctors']['list'] as &$doc ) {
			$words          = preg_split( '/\s+/u', trim( preg_replace( '/\(.*?\)/u', ' ', (string) $doc['name'] ) ) );
			$doc['initials'] = implode( '', array_map( static fn( $w ) => mb_substr( $w, 0, 1 ), array_slice( array_filter( $words ), 0, 2 ) ) );
			$doc['role']     = (string) ( $doc['role'] ?? '' ) !== '' ? $doc['role'] : ( $doc['specs'][0] ?? '' );
			if ( preg_match( '~/([^/]+?)(?:\.html)?/?$~', (string) $doc['href'], $m ) ) {
				$doc['id'] = $m[1];
			}
			$doc['since']  = '' === (string) ( $doc['since'] ?? '' ) ? null : (int) $doc['since'];
			$doc['price']  = '' === (string) ( $doc['price'] ?? '' ) ? null : (int) $doc['price'];
			$doc['kids']   = ! empty( $doc['kids'] );
			$doc['degree'] = in_array( $doc['degree'] ?? '', array( 'kmn', 'dmn' ), true ) ? $doc['degree'] : null;
			$avg           = (float) str_replace( ',', '.', (string) ( $doc['rating']['avg'] ?? '' ) );
			$count         = (int) ( $doc['rating']['count'] ?? 0 );
			$doc['rating'] = $count > 0 && $avg > 0 ? array( 'avg' => $avg, 'count' => $count ) : null;
		}
		unset( $doc );
		$total                     = (int) ( $d['doctors']['total'] ?? 0 );
		$d['doctors']['totalText'] = $total > 0 ? 'Все ' . $total . ' ' . ilh_plural( $total, 'врач', 'врача', 'врачей' ) : 'Все врачи';
	}
	if ( isset( $d['scan']['zones'] ) ) {
		foreach ( $d['scan']['zones'] as &$z ) {
			foreach ( array( 'mri', 'ct' ) as $k ) {
				$z[ $k ] = array_values( array_map( static fn( $s ) => array( 'name' => (string) $s['name'], 'price' => (int) $s['price'] ), $z[ $k ] ?? array() ) );
			}
		}
		unset( $z );
		$min = static function ( $k ) use ( $d ) {
			$all = array();
			foreach ( $d['scan']['zones'] as $z ) {
				foreach ( $z[ $k ] as $s ) {
					$all[] = $s['price'];
				}
			}
			return $all ? min( $all ) : 0;
		};
		foreach ( $d['compare']['rows'] ?? array() as $i => $row ) {
			if ( 'Стоимость' === $row[0] ) {
				$d['compare']['rows'][ $i ] = array( 'Стоимость', 'от ' . ilh_rub( $min( 'mri' ) ), 'от ' . ilh_rub( $min( 'ct' ) ) );
			}
		}
	}
	return $d;
}

/* ---------- «Специалисты»: the doctors catalogue ---------- */

/** The catalogue as built from the site (wordpress/build.mjs): doctors, and the options of the page's filters. */
function ilh_doctors_seed() {
	static $seed = null;
	if ( null === $seed ) {
		$seed = json_decode( (string) file_get_contents( ILH_DIR . 'data/doctors.json' ), true ); // phpcs:ignore WordPress.WP.AlternativeFunctions
		$seed = is_array( $seed ) ? $seed : array();
		$seed = array_merge( array( 'list' => array(), 'groups' => array(), 'addresses' => array(), 'days' => array() ), $seed );
	}
	return $seed;
}

/** The doctors as edited on the «Специалисты» admin page; until someone saves one, the list from the site. */
function ilh_doctors() {
	$saved = get_option( 'ilab_doctors' );
	return is_array( $saved ) ? $saved : ilh_doctors_seed()['list'];
}

/** Every address a doctor can work at, for the admin page and the cards («Казанское шоссе, 7 к1»). */
function ilh_doctor_addresses() {
	return array(
		'kazanskoe'   => 'Казанское шоссе, 7 к1',
		'novaya'      => 'ул. Новая, 28',
		'varvarskaya' => 'ул. Варварская, 13',
		'piskunova'   => 'ул. Пискунова, 21/2',
	);
}

/** The catalogue as the page gets it: the doctors with photos as URLs, and the filters. */
function ilh_catalog() {
	$seed         = ilh_doctors_seed();
	$seed['list'] = array_values( ilh_doctors() );
	return ilh_public( $seed );
}

/** Values the card computes from others, filled after every save: initials, id, numbers, the rating. */
function ilh_derive_doctor( $doc ) {
	$doc   = is_array( $doc ) ? $doc : array();
	$name  = trim( preg_replace( '/\s+/u', ' ', (string) ( $doc['name'] ?? '' ) ) );
	$words = preg_split( '/\s+/u', trim( preg_replace( '/\(.*?\)/u', ' ', $name ) ) );
	$specs = array_values( array_filter( array_map( 'trim', (array) ( $doc['specs'] ?? array() ) ), 'strlen' ) );
	$role  = trim( (string) ( $doc['role'] ?? '' ) );
	$times = array();
	foreach ( (array) ( $doc['times'] ?? array() ) as $t ) {
		if ( preg_match( '/^(\d{1,2})[:.](\d{2})$/', trim( (string) $t ), $m ) && (int) $m[1] < 24 && (int) $m[2] < 60 ) {
			$times[] = sprintf( '%02d:%s', (int) $m[1], $m[2] );
		}
	}
	$avg   = (float) str_replace( ',', '.', (string) ( $doc['rating']['avg'] ?? '' ) );
	$count = (int) ( $doc['rating']['count'] ?? 0 );
	$days  = ilh_doctors_seed()['days'];
	$out   = array(
		'id'        => (string) ( $doc['id'] ?? '' ),
		'name'      => $name,
		'role'      => '' !== $role ? $role : ( $specs[0] ?? '' ),
		'href'      => (string) ( $doc['href'] ?? '' ),
		'photo'     => '' === (string) ( $doc['photo'] ?? '' ) ? null : (string) $doc['photo'],
		'initials'  => implode( '', array_map( static fn( $w ) => mb_substr( $w, 0, 1 ), array_slice( array_filter( $words ), 0, 2 ) ) ),
		'groups'    => array_values( array_map( 'strval', (array) ( $doc['groups'] ?? array() ) ) ),
		'addresses' => array_values( array_map( 'strval', (array) ( $doc['addresses'] ?? array() ) ) ),
		'kids'      => ! empty( $doc['kids'] ),
		'price'     => '' === (string) ( $doc['price'] ?? '' ) ? null : (int) $doc['price'],
		'since'     => '' === (string) ( $doc['since'] ?? '' ) ? null : (int) $doc['since'],
		'day'       => in_array( $doc['day'] ?? '', $days, true ) ? $doc['day'] : ( $days[0] ?? '' ),
		'times'     => $times,
		'rating'    => $count > 0 && $avg > 0 ? array( 'avg' => min( 5, $avg ), 'count' => $count ) : null,
		'degree'    => in_array( $doc['degree'] ?? '', array( 'kmn', 'dmn' ), true ) ? $doc['degree'] : null,
		'gender'    => in_array( $doc['gender'] ?? '', array( 'f', 'm' ), true ) ? $doc['gender'] : null,
		'specs'     => $specs ? $specs : ( '' !== $role ? array( $role ) : array() ),
	);
	if ( '' === $out['id'] ) {
		// A new doctor: cards use the id in element ids and review links. Not taken from the link, which may be a department's page.
		$out['id'] = 'vrach-' . substr( md5( $name ), 0, 8 );
	}
	return $out;
}
