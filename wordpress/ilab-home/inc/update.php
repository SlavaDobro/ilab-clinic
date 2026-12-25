<?php
/**
 * After an update from version 1.1.0, which stored every block at the first save of any of them and the whole list of doctors.
 * What was never changed is dropped, so the new texts and pictures show; what was edited stays, with the new fields added.
 * data/previous.json has the marks (ilh_mark) of the texts version 1.1.0 came with; made by wordpress/tools/previous.php.
 *
 * @package IlabHome
 */

defined( 'ABSPATH' ) || exit;

add_action(
	'init',
	static function () {
		if ( ILH_VERSION === get_option( 'ilab_home_version' ) ) {
			return;
		}
		if ( ! get_option( 'ilab_home_version' ) ) {
			ilh_update_from_110();
		}
		update_option( 'ilab_home_version', ILH_VERSION );
	},
	1
);

function ilh_update_from_110() {
	$was   = ilh_data_file( 'previous' );
	$saved = get_option( 'ilab_home_content' );
	if ( is_array( $saved ) ) {
		$seed = ilh_seed();
		$keep = array();
		foreach ( array_intersect_key( $saved, $seed ) as $k => $v ) {
			if ( 'phoneHref' === $k || ilh_mark( $v ) === ( $was['content'][ $k ] ?? '' ) ) {
				continue;
			}
			if ( is_array( $v ) && ! array_is_list( $v ) ) {
				$v = array_merge( $seed[ $k ], $v );
			} elseif ( is_array( $v ) && is_array( $seed[ $k ][0] ?? null ) && isset( $seed[ $k ][0]['id'] ) ) {
				$by = array_column( $seed[ $k ], null, 'id' );
				$v  = array_map( static fn( $x ) => array_merge( $by[ $x['id'] ?? '' ] ?? array(), $x ), $v );
			}
			$keep[ $k ] = $v;
		}
		$ids = array_column( $saved['doctors']['list'] ?? array(), 'id' );
		if ( $ids && ilh_mark( $ids ) !== $was['homeDoctors'] ) {
			$keep['homeDoctors'] = $ids;
		}
		update_option( 'ilab_home_content', $keep, false );
	}

	$list = get_option( 'ilab_doctors' );
	if ( is_array( $list ) && ! isset( $list['docs'] ) ) {
		$new  = array( 'docs' => array(), 'removed' => array() );
		$list = array_column( $list, null, 'id' );
		foreach ( $list as $id => $doc ) {
			$old    = $was['doctors'][ $id ] ?? array();
			$edited = array_filter( array_intersect_key( $doc, $old ), static fn( $v, $k ) => ilh_mark( $v ) !== $old[ $k ], ARRAY_FILTER_USE_BOTH );
			$seed   = ilh_doctor_seed( $id );
			if ( $seed && $edited ) {
				$new['docs'][ $id ] = ilh_derive_doctor( array_merge( $seed, $edited ) );
			} elseif ( ! $seed && ! $old ) {
				$new['docs'][ $id ] = ilh_derive_doctor( $doc );
			}
		}
		$new['removed'] = array_values( array_intersect( array_diff( array_keys( $was['doctors'] ), array_keys( $list ) ), array_column( ilh_doctors_seed()['list'], 'id' ) ) );
		update_option( 'ilab_doctors', $new, false );
	}
}
