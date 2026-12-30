<?php
/**
 * Content of the new pages: the seed from the Astro site (data/*.json) with what was edited in the admin on top.
 * Only edited things are stored: ilab_home_content has the edited blocks (top-level keys of data/seed.json),
 * ilab_doctors the edited, added and removed doctors, ilab_prices the edited price lists. So an update of the plugin brings the new texts of everything else.
 *
 * @package IlabHome
 */

defined( 'ABSPATH' ) || exit;

/** A file of data/ as an array. */
function ilh_data_file( $name ) {
	static $files = array();
	if ( ! isset( $files[ $name ] ) ) {
		$data           = json_decode( (string) file_get_contents( ILH_DIR . "data/$name.json" ), true ); // phpcs:ignore WordPress.WP.AlternativeFunctions
		$files[ $name ] = is_array( $data ) ? $data : array();
	}
	return $files[ $name ];
}

/** The content as built from the site (wordpress/build.mjs). */
function ilh_seed() {
	return ilh_data_file( 'seed' );
}

/** The blocks edited in the admin. A block saved by an earlier version lacks the fields added since: they come from the seed. */
function ilh_saved() {
	$saved = get_option( 'ilab_home_content' );
	$saved = is_array( $saved ) ? array_intersect_key( $saved, ilh_seed() ) : array();
	foreach ( $saved as $k => $v ) {
		if ( is_array( $v ) && $v && ! array_is_list( $v ) ) {
			$saved[ $k ] = array_merge( ilh_seed()[ $k ], $v );
		}
	}
	return $saved;
}

/** The content as the pages show it: edited blocks over the seed, with the values computed from others. */
function ilh_content() {
	return ilh_derive( array_merge( ilh_seed(), ilh_saved() ) );
}

/** Stores edited content: only the blocks that differ from the site's own. */
function ilh_save_content( $data ) {
	$seed = ilh_derive( ilh_seed() );
	$data = ilh_derive( $data );
	$keep = array();
	foreach ( array_intersect_key( $data, $seed ) as $k => $v ) {
		if ( 'phoneHref' !== $k && ilh_mark( $v ) !== ilh_mark( $seed[ $k ] ) ) {
			$keep[ $k ] = $v;
		}
	}
	update_option( 'ilab_home_content', $keep, false );
}

/** Blocks each page needs; the rest stays out of the data printed for the browser. */
function ilh_blocks( $page ) {
	$shell = array( 'links', 'phone', 'phoneHref', 'hoursText', 'oms', 'footer', 'socials', 'legal', 'addresses' );
	$own   = array(
		'home' => array( 'intro', 'stories', 'slides', 'booking', 'quick', 'depts', 'deptsMore', 'cases', 'reviews' ),
		'scan' => array( 'scan', 'compare', 'uzi', 'scanPrices', 'prep', 'scanDocs', 'scanWhere' ),
	);
	return array_merge( $shell, $own[ $page ] ?? array() );
}

/**
 * Settings of the plugin itself. Who sees each new page, 'all' or 'editors': mode is the home page, doctors «Специалисты»,
 * doctor the doctors' own pages, scan «МРТ и КТ», prices «Услуги и цены». demo: sample free times for doctors without a booking widget.
 */
function ilh_settings() {
	$s = get_option( 'ilab_home_settings' );
	return array_merge(
		array(
			'mode'    => 'editors',
			'doctors' => 'editors',
			'doctor'  => 'editors',
			'scan'    => 'editors',
			'prices'  => 'editors',
			'demo'    => true,
		),
		is_array( $s ) ? $s : array()
	);
}

/** Whether this visitor gets a new page: 'home', 'doctors', 'doctor', 'scan' or 'prices'. */
function ilh_shown( $page ) {
	return 'all' === ilh_settings()[ 'home' === $page ? 'mode' : $page ] || current_user_can( 'edit_pages' );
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

/**
 * Mark of a value, the same for values that show the same on the page (4.9 and "4.9", null and "", spaces).
 * Tells edited things from the site's own, also those of version 1.1.0 (data/previous.json).
 */
function ilh_mark( $value ) {
	$plain = static function ( $v ) use ( &$plain ) {
		if ( is_array( $v ) ) {
			$v = array_filter( array_map( $plain, $v ), static fn( $x ) => '' !== $x && array() !== $x );
			if ( ! array_is_list( $v ) && array_filter( array_keys( $v ), 'is_string' ) ) {
				ksort( $v );
			} else {
				$v = array_values( $v );
			}
			return $v;
		}
		return trim( preg_replace( '/\s+/u', ' ', true === $v ? '1' : (string) $v ) );
	};
	return substr( md5( (string) wp_json_encode( $plain( $value ), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES ) ), 0, 10 );
}

/* ---------- Values the page shows in a fixed format, computed from the edited ones ---------- */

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

/** A decimal number typed with a comma or a point. */
function ilh_float( $v ) {
	return (float) str_replace( ',', '.', (string) $v );
}

/** Rows of a price list: a name and a whole price; rows without either are dropped. */
function ilh_price_rows( $rows ) {
	$out = array();
	foreach ( (array) $rows as $r ) {
		if ( '' !== trim( (string) ( $r['name'] ?? '' ) ) && (int) ( $r['price'] ?? 0 ) > 0 ) {
			$out[] = array( 'name' => (string) $r['name'], 'price' => (int) $r['price'] );
		}
	}
	return $out;
}

/** Gives every item of a list a code of its own ($key): the pages tell slides, stories, zones and addresses apart by it. */
function ilh_ids( $list, $prefix, $key = 'id' ) {
	$seen = array();
	$list = array_values( (array) $list );
	foreach ( $list as $i => $x ) {
		$id = (string) ( $x[ $key ] ?? '' );
		for ( $n = $i + 1; '' === $id || isset( $seen[ $id ] ); $n++ ) {
			$id = "$prefix-$n";
		}
		$seen[ $id ]        = true;
		$list[ $i ][ $key ] = $id;
	}
	return $list;
}

/** Fills the computed values: codes of list items, the phone link, dates, ratings, the price row of the MRI/CT table. */
function ilh_derive( $d ) {
	$d['addresses']           = ilh_ids( $d['addresses'], 'adres' );
	$d['stories']             = array_values( array_filter( ilh_ids( $d['stories'], 'story' ), static fn( $s ) => ! empty( $s['slides'] ) ) );
	$d['slides']              = ilh_ids( $d['slides'], 'slide' );
	$d['cases']               = ilh_ids( $d['cases'], 'case', 'file' );
	$d['scan']['zones']       = ilh_ids( $d['scan']['zones'], 'zone' );
	$d['uzi']['groups']       = ilh_ids( $d['uzi']['groups'], 'uzi' );
	$d['booking']['specs']    = array_values( array_unique( $d['booking']['specs'] ) );
	foreach ( $d['slides'] as &$s ) {
		// An empty list would replace the title of the slide with nothing.
		if ( empty( $s['lines'] ) ) {
			unset( $s['lines'] );
		} else {
			$s['lines'] = array_values( array_unique( $s['lines'] ) );
		}
	}
	unset( $s );
	$d['phoneHref']          = 'tel:' . preg_replace( '/[^+\d]/', '', $d['phone'] );
	$d['reviews']['avg']     = ilh_float( $d['reviews']['avg'] ?? 0 );
	$d['reviews']['site']    = ilh_float( $d['reviews']['site'] ?? 0 );
	$d['reviews']['avgText'] = number_format( $d['reviews']['avg'], 1, ',', '' );
	foreach ( $d['reviews']['quotes'] as &$q ) {
		$q['rating']   = max( 1, min( 5, (int) ( $q['rating'] ?? 5 ) ) );
		$q['dateText'] = ilh_date_text( $q['date'] ?? '' );
		if ( '' === trim( (string) ( $q['doctor']['name'] ?? '' ) ) ) {
			$q['doctor'] = null;
		}
	}
	unset( $q );
	$min = array( 'mri' => array(), 'ct' => array() );
	foreach ( $d['scan']['zones'] as &$z ) {
		foreach ( array( 'mri', 'ct' ) as $k ) {
			$z[ $k ]   = ilh_price_rows( $z[ $k ] ?? array() );
			$min[ $k ] = array_merge( $min[ $k ], array_column( $z[ $k ], 'price' ) );
		}
	}
	unset( $z );
	foreach ( $d['compare']['rows'] as $i => $row ) {
		if ( 'Стоимость' === $row[0] && $min['mri'] && $min['ct'] ) {
			$d['compare']['rows'][ $i ] = array( 'Стоимость', 'от ' . ilh_rub( min( $min['mri'] ) ), 'от ' . ilh_rub( min( $min['ct'] ) ) );
		}
	}
	foreach ( $d['uzi']['groups'] as &$g ) {
		$g['items'] = ilh_price_rows( $g['items'] ?? array() );
	}
	unset( $g );
	$d['uzi']['groups'] = array_values( array_filter( $d['uzi']['groups'], static fn( $g ) => (bool) $g['items'] ) );
	foreach ( $d['scanPrices']['tables'] as &$t ) {
		$t['rows'] = ilh_price_rows( $t['rows'] ?? array() );
	}
	unset( $t );
	return $d;
}

/* ---------- The booking form on the home page ---------- */

/** Clinics of the form, and which specialties have doctors where: a pair nobody works at cannot be chosen. */
function ilh_booking( $content ) {
	$addresses = array_values( array_filter( $content['addresses'], static fn( $a ) => ! empty( $a['main'] ) ) );
	$stems     = ilh_seed()['specStems'];
	$docs      = ilh_doctors();
	$map       = array();
	foreach ( array( 'adults', 'kids' ) as $who ) {
		foreach ( array_merge( array( '' ), $content['booking']['specs'] ) as $spec ) {
			$need  = '' === $spec ? array( '' ) : ( $stems[ $spec ] ?? array( mb_strtolower( $spec ) ) );
			$where = array();
			$any   = false;
			foreach ( $docs as $doc ) {
				$fits = 'kids' === $who ? $doc['kids'] : ( ! $doc['kids'] || array_diff( $doc['groups'], array( 'detyam' ) ) );
				$role = mb_strtolower( $doc['role'] );
				if ( $fits && array_filter( $need, static fn( $s ) => '' === $s || false !== strpos( $role, $s ) ) ) {
					$any    = true;
					$where += array_flip( $doc['addresses'] );
				}
			}
			$map[ $who ][ $spec ] = $any ? array_values( array_filter( array_column( $addresses, 'id' ), static fn( $id ) => isset( $where[ $id ] ) ) ) : null;
		}
	}
	$open = $map['adults'][''] ?? array();
	return array(
		'addresses' => array_map( static fn( $a ) => array( 'id' => $a['id'], 'title' => $a['title'], 'has' => in_array( $a['id'], (array) $open, true ) ), $addresses ),
		'map'       => $map,
	);
}
