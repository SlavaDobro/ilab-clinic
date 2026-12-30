<?php
/**
 * The doctors: cards of «Специалисты» and of the other pages, and the doctors' own pages.
 * data/doctors.json has the cards and the options of the filters, data/doctor-pages.json what only a doctor's page shows.
 * The option ilab_doctors: 'docs' => edited or added doctors by id (all the fields), 'removed' => ids of doctors taken off the site.
 *
 * @package IlabHome
 */

defined( 'ABSPATH' ) || exit;

/** Fields only a doctor's own page shows. */
const ILH_PAGE_FIELDS = array( 'photoLg', 'departments', 'quote', 'bio', 'education', 'accreditation', 'reviews', 'reserve', 'widget' );

/** The cards built from the site, and the options of the filters. */
function ilh_doctors_seed() {
	return array_merge( array( 'list' => array(), 'groups' => array(), 'addresses' => array(), 'days' => array(), 'departments' => array() ), ilh_data_file( 'doctors' ) );
}

/** What was edited in the admin. */
function ilh_doctors_saved() {
	$saved = get_option( 'ilab_doctors' );
	return array_merge( array( 'docs' => array(), 'removed' => array() ), is_array( $saved ) && isset( $saved['docs'] ) ? $saved : array() );
}

/** Every doctor of the site by id: fields of the card. Doctors with a photo go first, as on the site. */
function ilh_doctors() {
	static $list = null;
	if ( null !== $list ) {
		return $list;
	}
	$saved = ilh_doctors_saved();
	$all   = array_column( ilh_doctors_seed()['list'], null, 'id' );
	foreach ( $saved['docs'] as $id => $doc ) {
		$all[ $id ] = array_diff_key( $doc, array_flip( ILH_PAGE_FIELDS ) );
	}
	$all  = array_diff_key( $all, array_flip( $saved['removed'] ) );
	$list = array_filter( $all, static fn( $d ) => ! empty( $d['photo'] ) ) + $all;
	return $list;
}

/** One doctor with every field, or null. */
function ilh_doctor( $id ) {
	$saved = ilh_doctors_saved();
	if ( in_array( $id, $saved['removed'], true ) ) {
		return null;
	}
	return $saved['docs'][ $id ] ?? ilh_doctor_seed( $id );
}

/** One doctor as built from the site, or null. */
function ilh_doctor_seed( $id ) {
	$card = array_column( ilh_doctors_seed()['list'], null, 'id' )[ $id ] ?? null;
	return $card ? array_merge( array_fill_keys( ILH_PAGE_FIELDS, null ), ilh_data_file( 'doctor-pages' )[ $id ] ?? array(), $card ) : null;
}

/** Departments of a doctor by id. */
function ilh_doctor_departments( $id ) {
	$saved = ilh_doctors_saved()['docs'];
	return (array) ( isset( $saved[ $id ] ) ? $saved[ $id ]['departments'] ?? array() : ilh_data_file( 'doctor-pages' )[ $id ]['departments'] ?? array() );
}

/** Addresses a doctor can work at: id => name. */
function ilh_doctor_addresses() {
	return array_column( ilh_content()['addresses'], 'title', 'id' ) + array_column( ilh_seed()['addresses'], 'title', 'id' );
}

/** A card as the page gets it: links for this visitor, the week, the nearest sample times, the clinic's rating instead of a missing one. */
function ilh_card( $doc, $now ) {
	static $common = null;
	if ( null === $common ) {
		$content = ilh_content();
		$common  = array(
			'pages'   => ilh_shown( 'doctor' ),
			'reviews' => $content['links']['reviews'],
			'avg'     => $content['reviews']['site'],
			// Addresses added or renamed in the admin: the card has short names of the site's own ones only.
			'names'   => array_diff_assoc( array_column( $content['addresses'], 'title', 'id' ), array_column( ilh_seed()['addresses'], 'title', 'id' ) ),
		);
	}
	$week = ilh_week_of( $doc['schedule'] ?? array() );
	$card = array_diff_key( $doc, array( 'schedule' => 1, 'hasPage' => 1 ) );
	// The new page of a doctor lives at the old address. Doctors the old site has no page for: until the new pages are on, the card leads to the department.
	$card['href']        = $common['pages'] || ! empty( $doc['hasPage'] ) ? home_url( '/' . $doc['id'] . '.html', 'relative' ) : $doc['href'];
	$card['reviewsHref'] = $common['pages'] && $doc['rating'] ? $card['href'] . '#reviews' : $common['reviews'];
	$card['week']        = $week;
	if ( isset( $common['names'][ $doc['addresses'][0] ?? '' ] ) ) {
		$card['addressName'] = $common['names'][ $doc['addresses'][0] ];
	}
	if ( ! $doc['rating'] && $common['avg'] > 0 ) {
		$card['clinicRating'] = $common['avg'];
	}
	return ilh_public( array_merge( $card, ilh_nearest( $doc['id'], $week, $now ) ) );
}

/** Cards of these doctors, in this order; those no longer on the site are skipped. */
function ilh_cards( $ids ) {
	$all = ilh_doctors();
	$now = (int) floor( microtime( true ) * 1000 );
	$out = array();
	foreach ( (array) $ids as $id ) {
		if ( isset( $all[ $id ] ) ) {
			$out[] = ilh_card( $all[ $id ], $now );
		}
	}
	return $out;
}

/** «Специалисты»: every card and the filters. */
function ilh_catalog() {
	$seed = ilh_doctors_seed();
	$main = array_filter( ilh_content()['addresses'], static fn( $a ) => ! empty( $a['main'] ) );
	return array(
		'list'      => ilh_cards( array_keys( ilh_doctors() ) ),
		'groups'    => $seed['groups'],
		'addresses' => array_values( array_map( static fn( $a ) => array( 'id' => $a['id'], 'title' => $a['title'] ), $main ) ),
		'days'      => $seed['days'],
	);
}

/** «Похожие врачи»: the same first specialty, then the same first department (astro/src/site/DoctorPage.astro). */
function ilh_similar( $doc ) {
	$key = '';
	foreach ( preg_split( '/[-\s]/u', mb_strtolower( $doc['specs'][0] ?? '' ) ) as $w ) {
		if ( mb_strlen( $w ) > 4 ) {
			$key = $w;
			break;
		}
	}
	$dept = $doc['departments'][0] ?? '';
	$same = array();
	$near = array();
	foreach ( ilh_doctors() as $id => $d ) {
		if ( $id === $doc['id'] ) {
			continue;
		}
		if ( '' !== $key && array_filter( $d['specs'], static fn( $s ) => false !== strpos( mb_strtolower( $s ), $key ) ) ) {
			$same[ $id ] = $d;
		} elseif ( '' !== $dept && in_array( $dept, ilh_doctor_departments( $id ), true ) ) {
			$near[ $id ] = $d;
		}
	}
	$all = $same + $near;
	$all = array_filter( $all, static fn( $d ) => ! empty( $d['photo'] ) ) + $all;
	return ilh_cards( array_slice( array_keys( $all ), 0, 4 ) );
}

/** A doctor's page: everything it shows. */
function ilh_doctor_page( $id ) {
	$doc   = ilh_doctor( $id );
	$book  = ilh_booking_of( $doc );
	$depts = array_column( ilh_doctors_seed()['departments'], null, 'id' );
	$where = ilh_doctor_addresses();
	$list  = array();
	foreach ( (array) $doc['reviews'] as $r ) {
		$list[] = array( 'name' => (string) $r['name'], 'date' => (string) $r['date'], 'dateText' => ilh_date_text( $r['date'] ), 'rating' => (int) $r['rating'], 'text' => (string) $r['text'] );
	}
	$avg = ilh_content()['reviews']['site'];
	return ilh_public(
		array(
			'id'            => $doc['id'],
			'name'          => $doc['name'],
			'photo'         => $doc['photo'],
			'photoLg'       => $doc['photoLg'],
			'initials'      => $doc['initials'],
			'specs'         => $doc['specs'],
			'since'         => $doc['since'],
			'degree'        => $doc['degree'],
			'price'         => $doc['price'],
			'rating'        => $doc['rating'],
			'clinicRating'  => ! $doc['rating'] && $avg > 0 ? $avg : null,
			'week'          => ilh_week_of( $doc['schedule'] ),
			'addresses'     => array_values( array_filter( array_map( static fn( $a ) => isset( $where[ $a ] ) ? array( 'id' => $a, 'title' => $where[ $a ] ) : null, $doc['addresses'] ) ) ),
			'departments'   => array_values( array_filter( array_map( static fn( $x ) => $depts[ $x ] ?? null, (array) $doc['departments'] ) ) ),
			'quote'         => (string) $doc['quote'],
			'bio'           => (array) $doc['bio'],
			'education'     => (array) $doc['education'],
			'accreditation' => (array) $doc['accreditation'],
			'reviews'       => $list,
			'reserve'       => $book['reserve'],
			'widget'        => $book['widget'],
		)
	);
}

/** <title> and description of a doctor's page, for doctors the old site has no page for. */
function ilh_doctor_meta( $id ) {
	$doc = ilh_doctors()[ $id ];
	return array(
		'title'       => $doc['name'] . ': запись на приём',
		'description' => $doc['name'] . ', ' . mb_strtolower( implode( ', ', $doc['specs'] ) ) . '. Отзывы, опыт, цена первичного приёма и запись в клинику ИмиджЛаб.',
	);
}

/* ---------- Saving ---------- */

/** «Иванов Иван Иванович» → «ivanov-ivan-ivanovich», the way the addresses of the old site are made. */
function ilh_slug( $name ) {
	$map  = array_combine(
		array( 'а', 'б', 'в', 'г', 'д', 'е', 'ё', 'ж', 'з', 'и', 'й', 'к', 'л', 'м', 'н', 'о', 'п', 'р', 'с', 'т', 'у', 'ф', 'х', 'ц', 'ч', 'ш', 'щ', 'ъ', 'ы', 'ь', 'э', 'ю', 'я' ),
		array( 'a', 'b', 'v', 'g', 'd', 'e', 'yo', 'zh', 'z', 'i', 'j', 'k', 'l', 'm', 'n', 'o', 'p', 'r', 's', 't', 'u', 'f', 'h', 'ts', 'ch', 'sh', 'shh', '', 'y', '', 'e', 'yu', 'ya' )
	);
	return trim( preg_replace( '/[^a-z0-9]+/', '-', strtr( mb_strtolower( $name ), $map ) ), '-' );
}

/** Fills the values computed from others: initials, the rating from the reviews, the lists without empty lines. */
function ilh_derive_doctor( $doc ) {
	$lines  = static fn( $v ) => array_values( array_filter( array_map( 'trim', array_map( 'strval', (array) $v ) ), 'strlen' ) );
	$number = static fn( $v ) => '' === (string) $v ? null : (int) $v;
	$name   = trim( preg_replace( '/\s+/u', ' ', (string) ( $doc['name'] ?? '' ) ) );
	$words  = array_filter( preg_split( '/\s+/u', trim( preg_replace( '/\(.*?\)/u', ' ', $name ) ) ) );
	$specs  = $lines( $doc['specs'] ?? array() );
	$role   = trim( (string) ( $doc['role'] ?? '' ) );
	$photo  = (string) ( $doc['photo'] ?? '' );
	$list   = array();
	foreach ( (array) ( $doc['reviews'] ?? array() ) as $r ) {
		if ( '' !== trim( (string) ( $r['text'] ?? '' ) ) ) {
			$list[] = array( 'name' => (string) ( $r['name'] ?? '' ), 'date' => (string) ( $r['date'] ?? '' ), 'rating' => max( 1, min( 5, (int) ( $r['rating'] ?? 5 ) ) ), 'text' => trim( (string) $r['text'] ) );
		}
	}
	$sum = array_sum( array_column( $list, 'rating' ) );
	return array(
		'id'            => (string) ( $doc['id'] ?? '' ),
		'name'          => $name,
		'role'          => '' !== $role ? $role : ( $specs[0] ?? '' ),
		'href'          => (string) ( $doc['href'] ?? '' ),
		'photo'         => '' === $photo ? null : $photo,
		'initials'      => implode( '', array_map( static fn( $w ) => mb_substr( $w, 0, 1 ), array_slice( array_values( $words ), 0, 2 ) ) ),
		'groups'        => $lines( $doc['groups'] ?? array() ),
		'addresses'     => $lines( $doc['addresses'] ?? array() ),
		'kids'          => ! empty( $doc['kids'] ),
		'price'         => $number( $doc['price'] ?? '' ),
		'since'         => $number( $doc['since'] ?? '' ),
		'rating'        => $list ? array( 'avg' => round( $sum / count( $list ), 1 ), 'count' => count( $list ) ) : null,
		'degree'        => in_array( $doc['degree'] ?? '', array( 'kmn', 'dmn' ), true ) ? $doc['degree'] : null,
		'gender'        => in_array( $doc['gender'] ?? '', array( 'f', 'm' ), true ) ? $doc['gender'] : null,
		'specs'         => $specs ? $specs : ( '' !== $role ? array( $role ) : array() ),
		'hasPage'       => ! empty( $doc['hasPage'] ),
		'schedule'      => $lines( $doc['schedule'] ?? array() ),
		// The larger photo belongs to the site's own photo: a new one is used for both.
		'photoLg'       => '' !== $photo && 0 === strpos( $photo, '@media/' ) ? ( $doc['photoLg'] ?? null ) : null,
		'departments'   => $lines( $doc['departments'] ?? array() ),
		'quote'         => trim( (string) ( $doc['quote'] ?? '' ) ),
		'bio'           => $lines( $doc['bio'] ?? array() ),
		'education'     => $lines( $doc['education'] ?? array() ),
		'accreditation' => $lines( $doc['accreditation'] ?? array() ),
		'reviews'       => $list,
		'reserve'       => trim( (string) ( $doc['reserve'] ?? '' ) ),
		'widget'        => trim( (string) ( $doc['widget'] ?? '' ) ),
	);
}

/** Stores one doctor; one that is back to the site's own data is not kept as edited. Returns the id. */
function ilh_save_doctor( $doc ) {
	$saved = ilh_doctors_saved();
	$doc   = ilh_derive_doctor( $doc );
	if ( '' === $doc['id'] ) {
		$taken = ilh_doctors() + array_flip( $saved['removed'] ) + array_column( ilh_doctors_seed()['list'], null, 'id' );
		$slug  = ilh_slug( $doc['name'] );
		$slug  = '' === $slug ? 'vrach' : $slug;
		$id    = $slug;
		for ( $n = 2; isset( $taken[ $id ] ); $n++ ) {
			$id = "$slug-$n";
		}
		$doc['id'] = $id;
	}
	$seed = ilh_doctor_seed( $doc['id'] );
	if ( $seed && ilh_mark( ilh_derive_doctor( $seed ) ) === ilh_mark( $doc ) ) {
		unset( $saved['docs'][ $doc['id'] ] );
	} else {
		$saved['docs'][ $doc['id'] ] = $doc;
	}
	$saved['removed'] = array_values( array_diff( $saved['removed'], array( $doc['id'] ) ) );
	update_option( 'ilab_doctors', $saved, false );
	return $doc['id'];
}

/** Takes a doctor off the site, or ($back) puts the site's own data back. */
function ilh_drop_doctor( $id, $back = false ) {
	$saved = ilh_doctors_saved();
	unset( $saved['docs'][ $id ] );
	$saved['removed'] = array_values( array_diff( $saved['removed'], array( $id ) ) );
	if ( ! $back && ilh_doctor_seed( $id ) ) {
		$saved['removed'][] = $id;
	}
	update_option( 'ilab_doctors', $saved, false );
}
