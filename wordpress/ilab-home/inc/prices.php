<?php
/**
 * The price lists of «Услуги и цены» (/ceny.html): the lists from the Astro site (data/prices.json) with the departments
 * edited on the «Цены» admin page on top. The option ilab_prices has only the edited ones: id => name, sections.
 * An item is name, price (whole roubles, 0 is «Бесплатно», null if there is only text), from («от»), promo («акция»), text.
 *
 * @package IlabHome
 */

defined( 'ABSPATH' ) || exit;

/** The departments edited in the admin, by id. */
function ilh_prices_saved() {
	$saved = get_option( 'ilab_prices' );
	return is_array( $saved ) ? $saved : array();
}

/** The departments with their price lists, by id, in the order of the page. */
function ilh_prices() {
	$out   = array_column( ilh_data_file( 'prices' )['depts'] ?? array(), null, 'id' );
	$saved = ilh_prices_saved();
	foreach ( $out as $id => $dept ) {
		$out[ $id ] = array_merge( $dept, array_intersect_key( $saved[ $id ] ?? array(), array( 'name' => 1, 'sections' => 1 ) ) );
	}
	return $out;
}

/** Stores the price list of one department; a list that is the same as the site's own is not kept. $new null drops the edits. */
function ilh_save_prices( $id, $new ) {
	$seed  = array_column( ilh_data_file( 'prices' )['depts'] ?? array(), null, 'id' )[ $id ] ?? null;
	$saved = ilh_prices_saved();
	unset( $saved[ $id ] );
	if ( $seed && $new ) {
		$new['name']     = '' !== trim( (string) $new['name'] ) ? $new['name'] : $seed['name'];
		$new['sections'] = array_values( array_filter( $new['sections'], static fn( $s ) => ! empty( $s['items'] ) ) );
		$own             = array( 'name' => $seed['name'], 'sections' => $seed['sections'] );
		if ( ilh_mark( $new ) !== ilh_mark( $own ) ) {
			$saved[ $id ] = $new;
		}
	}
	update_option( 'ilab_prices', $saved, false );
}

/** The lists as one string for the page (the format is described in astro/src/site/prices-data.ts, priceCatalog). */
function ilh_prices_raw( $depts ) {
	// A name must not look like the start of a department or a section, nor break the line.
	$text  = static fn( $v ) => preg_replace( array( '/[\t\r\n]+/u', '/^[#§\s]+/u' ), array( ' ', '' ), (string) $v );
	$lines = array();
	foreach ( $depts as $dept ) {
		$lines[] = '#' . $dept['id'] . "\t" . $text( $dept['name'] );
		foreach ( $dept['sections'] as $section ) {
			$lines[] = '§' . $text( $section['title'] );
			foreach ( $section['items'] as $it ) {
				$row = array( $text( $it['name'] ), $it['price'] ?? '', ( empty( $it['from'] ) ? 0 : 1 ) + ( empty( $it['promo'] ) ? 0 : 2 ) );
				if ( '' !== (string) ( $it['text'] ?? '' ) ) {
					$row[] = $text( $it['text'] );
				}
				$lines[] = implode( "\t", $row );
			}
		}
	}
	return implode( "\n", $lines );
}

/** What the page's component gets: the lists, the icons, and the links of departments whose page has another address. */
function ilh_prices_props() {
	$depts = ilh_prices();
	$hrefs = array_column( $depts, 'href', 'id' );
	return array(
		'raw'    => ilh_prices_raw( $depts ),
		'icons'  => ilh_public( array_filter( array_column( $depts, 'icon', 'id' ) ) ),
		'hrefs'  => array_filter( $hrefs, static fn( $href, $id ) => "/$id.html" !== $href, ARRAY_FILTER_USE_BOTH ),
		'labsId' => ilh_data_file( 'prices' )['labsId'] ?? '',
	);
}

/** A price as it is typed in the admin: «1 500», «от 1 500», «бесплатно» or any other text. */
function ilh_price_typed( $it ) {
	if ( ! isset( $it['price'] ) ) {
		return (string) ( $it['text'] ?? '' );
	}
	return 0 === (int) $it['price'] ? 'бесплатно' : ( empty( $it['from'] ) ? '' : 'от ' ) . number_format( (float) $it['price'], 0, ',', ' ' );
}

/** The reverse of ilh_price_typed(): price, from and text of an item. */
function ilh_price_parse( $typed ) {
	$typed = trim( preg_replace( '/[\s\x{00A0}\x{202F}]+/u', ' ', (string) $typed ) );
	if ( preg_match( '/^(от )?(\d[\d ]*)(?:[.,]\d{1,2})?(?: ?(?:₽|руб\.?|рублей|р\.?))?$/ui', $typed, $m ) ) {
		$price = (int) str_replace( ' ', '', $m[2] );
		return array( 'price' => $price, 'from' => '' !== $m[1] && $price > 0, 'text' => '' );
	}
	if ( 'бесплатно' === mb_strtolower( $typed ) ) {
		return array( 'price' => 0, 'from' => false, 'text' => '' );
	}
	return array( 'price' => null, 'from' => false, 'text' => $typed );
}
