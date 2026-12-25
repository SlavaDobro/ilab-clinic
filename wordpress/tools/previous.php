<?php
/**
 * Marks of the texts a published version came with (ilab-home/data/previous.json): after an update the plugin tells by them
 * what the clinic has edited (ilab-home/inc/update.php). Run once per published version, on the files of that version:
 *   php previous.php <plugin folder> <seed.json> <doctors.json> > previous.json
 */
define( 'ABSPATH', '/' );
function wp_json_encode( $v, $f = 0 ) {
	return json_encode( $v, $f );
}
require $argv[1] . '/inc/content.php';
$seed    = json_decode( file_get_contents( $argv[2] ), true );
$doctors = json_decode( file_get_contents( $argv[3] ), true );
$fields  = array_flip( array( 'name', 'photo', 'specs', 'role', 'groups', 'addresses', 'kids', 'degree', 'gender', 'since', 'price' ) );
$out     = array(
	'content'     => array_map( 'ilh_mark', $seed ),
	'homeDoctors' => ilh_mark( array_column( $seed['doctors']['list'], 'id' ) ),
	'doctors'     => array(),
);
foreach ( $doctors['list'] as $d ) {
	$out['doctors'][ $d['id'] ] = array_map( 'ilh_mark', array_intersect_key( $d, $fields ) );
}
echo json_encode( $out, JSON_PRETTY_PRINT ) . "\n";
