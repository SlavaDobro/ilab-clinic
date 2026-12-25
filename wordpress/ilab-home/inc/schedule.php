<?php
/**
 * The doctors' working hours, and the SAMPLE free times shown until the clinic's schedule is connected.
 * The same rules as astro/src/lib/schedule.ts: the browser counts them again from the visitor's clock,
 * so both sides must agree on every minute (wordpress/tools/schedule-check.mjs compares them).
 *
 * @package IlabHome
 */

defined( 'ABSPATH' ) || exit;

/** The line of a schedule: «пн, ср.: с 8-00 до 14-00». */
const ILH_HOURS = '/^((?:(?:пн|вт|ср|чт|пт|сб|вс)[\s.,:]*)+)(?:[сc]\s*)?(\d{1,2})[-:](\d{2})\s*до\s*(\d{1,2})[-:](\d{2})/iu';

/** Hours by weekday (0 is Sunday) in minutes, null on a day off; null instead of the week when there is no schedule. */
function ilh_week_of( $lines ) {
	$dow  = array( 'вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб' );
	$week = array_fill( 0, 7, null );
	foreach ( (array) $lines as $line ) {
		if ( ! preg_match( ILH_HOURS, trim( (string) $line ), $m ) ) {
			continue;
		}
		preg_match_all( '/пн|вт|ср|чт|пт|сб|вс/u', mb_strtolower( $m[1] ), $days );
		foreach ( $days[0] as $d ) {
			$week[ array_search( $d, $dow, true ) ] = array( $m[2] * 60 + $m[3], $m[4] * 60 + $m[5] );
		}
	}
	return array_filter( $week ) ? $week : null;
}

/** Moscow calendar day as a number, and the Moscow clock «09:30». $now is in milliseconds, like Date.now(). */
function ilh_day_number( $now ) {
	return (int) floor( ( $now + 10800000 ) / 86400000 );
}

/** One more piece of the hash in schedule.ts; $h is the state after the pieces before it. */
function ilh_hash_step( $h, $s ) {
	for ( $i = 0, $n = strlen( $s ); $i < $n; $i++ ) {
		$h = ( $h * 31 + ord( $s[ $i ] ) ) & 0xFFFFFFFF;
	}
	return $h;
}
function ilh_hash_end( $h ) {
	return ( $h ^ ( $h >> 13 ) ) & 0xFFFFFFFF;
}

/** SAMPLE free times of one day (demoDay in schedule.ts). $id has Latin letters, digits and hyphens only. */
function ilh_demo_times( $id, $week, $n, $now ) {
	$own = $week ? $week[ ( $n + 4 ) % 7 ] : null; // Day 0 is Thursday, 1 January 1970.
	if ( $week && ! $own ) {
		return array();
	}
	list( $from, $to ) = $own ? $own : array( 540, 1140 );
	$start             = ilh_hash_step( 7, $id . $n );
	if ( ( ! $week || count( array_filter( $week ) ) > 2 ) && 0 === ilh_hash_end( $start ) % 6 ) {
		return array();
	}
	$all   = array();
	$times = array();
	for ( $t = $from; $t + 30 <= $to; $t += 30 ) {
		$time  = sprintf( '%02d:%02d', intdiv( $t, 60 ), $t % 60 );
		$all[] = $time;
		if ( ilh_hash_end( ilh_hash_step( $start, $time ) ) % 5 < 2 ) {
			$times[] = $time;
		}
	}
	if ( ! $all ) {
		return array();
	}
	$times = $times ? array_slice( $times, 0, 8 ) : array( $all[ ilh_hash_end( $start ) % count( $all ) ] );
	if ( ilh_day_number( $now ) === $n ) {
		$clock = gmdate( 'H:i', (int) floor( ( $now + 10800000 ) / 1000 ) );
		$times = array_values( array_filter( $times, static fn( $t ) => strcmp( $t, $clock ) > 0 ) );
	}
	return $times;
}

/** The nearest day with a free time for a card, plus today, tomorrow and the day after for the date filter. */
function ilh_nearest( $id, $week, $now ) {
	$today = ilh_day_number( $now );
	$near  = array();
	for ( $i = 0; $i < 3; $i++ ) {
		$near[] = ilh_demo_times( $id, $week, $today + $i, $now );
	}
	for ( $i = 0; $i < 14; $i++ ) {
		$times = $near[ $i ] ?? ilh_demo_times( $id, $week, $today + $i, $now );
		if ( $times ) {
			return array( 'today' => $today, 'at' => $i, 'times' => $times, 'near' => $near );
		}
	}
	return array( 'today' => $today, 'at' => 14, 'times' => array(), 'near' => $near );
}
