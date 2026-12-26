<?php
/**
 * The new pages on the front end: the home page, «Специалисты» (/specialisty.html), the doctors' own pages (/<id>.html),
 * «МРТ и КТ» (/diagnostika.html) and «Услуги и цены» (/ceny.html). Which visitors get them, their assets and their HTML.
 *
 * @package IlabHome
 */

defined( 'ABSPATH' ) || exit;

/** The pages of the plugin: component of inc/templates.php and browser bundle; path and texts for search where the page has its own. */
function ilh_pages() {
	return array(
		'home'    => array(
			'component' => 'HomeApp',
			'bundle'    => 'app',
		),
		'doctors' => array(
			'component'   => 'DoctorsApp',
			'bundle'      => 'doctors',
			'path'        => 'specialisty.html',
			'title'       => 'Специалисты клиники ИмиджЛаб: подбор и запись на приём',
			'description' => 'Врачи клиники ИмиджЛаб в Нижнем Новгороде: поиск по фамилии и специальности, стаж, стоимость приёма, отзывы и запись. Взрослые и детские специалисты.',
		),
		'doctor'  => array(
			'component' => 'DoctorApp',
			'bundle'    => 'doctor',
		),
		'scan'    => array(
			'component' => 'ScanApp',
			'bundle'    => 'scan',
			'path'      => 'diagnostika.html',
		),
		'prices'  => array(
			'component'   => 'PricesApp',
			'bundle'      => 'prices',
			'path'        => 'ceny.html',
			'title'       => 'Услуги и цены клиники ИмиджЛаб',
			'description' => 'Услуги и цены клиники ИмиджЛаб в Нижнем Новгороде: приёмы врачей, диагностика, анализы и процедуры. Найдите услугу и цену.',
		),
	);
}

/** Path of this request below the site's address: «specialisty.html». */
function ilh_request_path() {
	$path = (string) wp_parse_url( isset( $_SERVER['REQUEST_URI'] ) ? wp_unslash( $_SERVER['REQUEST_URI'] ) : '', PHP_URL_PATH ); // phpcs:ignore WordPress.Security.ValidatedSanitizedInput.InputNotSanitized
	$home = rtrim( (string) wp_parse_url( home_url( '/' ), PHP_URL_PATH ), '/' );
	if ( '' !== $home && 0 === strpos( $path, $home ) ) {
		$path = substr( $path, strlen( $home ) );
	}
	return ltrim( rawurldecode( $path ), '/' );
}

/** The doctor whose page this address is, or ''. */
function ilh_requested_doctor() {
	return preg_match( '/^([a-z0-9-]+)\.html$/', ilh_request_path(), $m ) && isset( ilh_doctors()[ $m[1] ] ) ? $m[1] : '';
}

/**
 * Which new page this request gets: a key of ilh_pages() or ''.
 * A page is shown to everybody or, while it is being checked, only to the site's editors (ilh_settings()).
 * Editors can still look at the old pages with ?ilab_home=old.
 */
function ilh_page() {
	static $page = null;
	if ( null !== $page ) {
		return $page;
	}
	$page = '';
	if ( is_admin() || wp_doing_ajax() || ( defined( 'REST_REQUEST' ) && REST_REQUEST ) || is_feed() || is_customize_preview() ) {
		return $page;
	}
	$asked = isset( $_GET['ilab_home'] ) ? sanitize_key( wp_unslash( $_GET['ilab_home'] ) ) : ''; // phpcs:ignore WordPress.Security.NonceVerification
	if ( 'old' === $asked && current_user_can( 'edit_pages' ) ) {
		return $page;
	}
	$found = array_search( ilh_request_path(), array_filter( array_map( static fn( $p ) => $p['path'] ?? '', ilh_pages() ) ), true );
	if ( ! $found ) {
		$found = is_front_page() && ! is_paged() ? 'home' : ( ilh_requested_doctor() ? 'doctor' : '' );
	}
	if ( $found && ilh_shown( $found ) ) {
		$page = $found;
	}
	return $page;
}

/** Whether this is a new page with an address of its own: the site may have no post there, or one that sends the visitor elsewhere. */
function ilh_own_address() {
	return ilh_page() && 'home' !== ilh_page();
}

/*
 * On the clinic's site /specialisty.html is a page that the Page Links To plugin sends on to the specialists of one department
 * (template_redirect, priority 10): while the new page is on, that redirect is skipped. Switching the page off brings it back.
 * Where there is no such page (some doctors), the address must not end in a 404, nor be sent to a page with a similar name.
 */
add_action(
	'template_redirect',
	static function () {
		if ( ilh_own_address() ) {
			status_header( 200 );
			if ( class_exists( 'CWS_PageLinksTo' ) && CWS_PageLinksTo::get_instance() ) {
				remove_action( 'template_redirect', array( CWS_PageLinksTo::get_instance(), 'template_redirect' ), 10 );
			}
		}
	},
	0
);
add_filter(
	'pre_handle_404',
	static function ( $handled ) {
		return ilh_own_address() ? true : $handled;
	}
);
add_filter(
	'redirect_canonical',
	static function ( $to ) {
		return ilh_own_address() ? false : $to;
	}
);

add_filter(
	'template_include',
	static function ( $template ) {
		return ilh_page() ? ILH_DIR . 'templates/page.php' : $template;
	},
	99
);

/**
 * Title, description and address for search, or null where the clinic's own (from the SEO plugin) stay: the home page and
 * the doctors who have a page on the old site. /diagnostika.html was an article about dental diagnostics, so its texts do not fit the new page;
 * on /ceny.html the SEO plugin's description is the headings of the old page run together.
 */
function ilh_meta() {
	static $meta = false;
	if ( false !== $meta ) {
		return $meta;
	}
	$meta = null;
	$page = ilh_page();
	if ( isset( ilh_pages()[ $page ]['title'] ) ) {
		$meta = array_intersect_key( ilh_pages()[ $page ], array_flip( array( 'title', 'description' ) ) );
	} elseif ( 'scan' === $page ) {
		$scan = ilh_content()['scan'];
		$meta = array( 'title' => $scan['metaTitle'], 'description' => $scan['metaDescription'] );
	} elseif ( 'doctor' === $page && ! get_queried_object_id() ) {
		$meta = ilh_doctor_meta( ilh_requested_doctor() );
	}
	if ( $meta ) {
		$meta['url'] = home_url( '/' . ilh_request_path() );
	}
	return $meta;
}
foreach ( array(
	'pre_get_document_title' => 'title',
	'aioseo_title'           => 'title',
	'aioseo_description'     => 'description',
	'aioseo_canonical_url'   => 'url',
) as $ilh_hook => $ilh_key ) {
	add_filter( $ilh_hook, static fn( $value ) => ilh_meta()[ $ilh_key ] ?? $value, 99 );
}
unset( $ilh_hook, $ilh_key );

/* Only the page's own styles and scripts, and those of the online booking (ilh_keep_asset): the old theme's CSS and jQuery plugins would fight the new design. */
add_action(
	'wp_enqueue_scripts',
	static function () {
		$page = ilh_page();
		if ( ! $page ) {
			return;
		}
		$keep = array( 'ilab-home', 'ilab-home-font', 'admin-bar', 'dashicons' );
		foreach ( wp_styles()->queue as $handle ) {
			if ( ! in_array( $handle, $keep, true ) && ! ilh_keep_asset( $handle, wp_styles() ) ) {
				wp_dequeue_style( $handle );
			}
		}
		foreach ( wp_scripts()->queue as $handle ) {
			if ( ! in_array( $handle, $keep, true ) && ! ilh_keep_asset( $handle, wp_scripts() ) ) {
				wp_dequeue_script( $handle );
			}
		}
		$bundle = ilh_pages()[ $page ]['bundle'];
		wp_enqueue_style( 'ilab-home-font', 'https://fonts.googleapis.com/css2?family=Onest:wght@400..700&display=swap', array(), null ); // phpcs:ignore WordPress.WP.EnqueuedResourceParameters.MissingVersion
		wp_enqueue_style( 'ilab-home', ILH_URL . "assets/$bundle.css", array(), ILH_VERSION . '-' . filemtime( ILH_DIR . "assets/$bundle.css" ) );
		wp_enqueue_script( 'ilab-home', ILH_URL . "assets/$bundle.js", array(), ILH_VERSION . '-' . filemtime( ILH_DIR . "assets/$bundle.js" ), array( 'in_footer' => true, 'strategy' => 'defer' ) );
	},
	999
);

add_filter(
	'script_loader_tag',
	static function ( $tag, $handle ) {
		return 'ilab-home' === $handle ? str_replace( '<script ', '<script type="module" ', $tag ) : $tag;
	},
	10,
	2
);

add_action(
	'wp_head',
	static function () {
		$page = ilh_page();
		if ( ! $page ) {
			return;
		}
		echo '<link rel="preconnect" href="https://fonts.googleapis.com">' . "\n";
		echo '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>' . "\n";
		if ( ilh_meta() && ( ! function_exists( 'aioseo' ) || ! get_queried_object_id() ) ) {
			// Nobody else prints the description of an address that has no post, the SEO plugin included.
			printf( '<meta name="description" content="%s">' . "\n", esc_attr( ilh_meta()['description'] ) );
		}
		if ( 'home' !== $page ) {
			return;
		}
		// The banner's first photo is the largest thing on the first screen.
		$first = ilh_public( ilh_content() )['slides'][0] ?? null;
		if ( $first && ! empty( $first['src'] ) ) {
			printf( '<link rel="preload" as="image" href="%s" media="(min-width: 761px)" fetchpriority="high">' . "\n", esc_url( $first['src'] ) );
		}
	},
	1
);

/** Properties of the page's component: the content it needs with pictures as URLs, and the page's own data. */
function ilh_props( $page ) {
	$content = ilh_content();
	$props   = array(
		'd'     => ilh_public( array_intersect_key( $content, array_flip( ilh_blocks( $page ) ) ) ),
		'media' => untrailingslashit( ILH_URL . 'assets/media' ),
	);
	$demo    = ! empty( ilh_settings()['demo'] ) && ! ilh_booking_on();
	if ( 'home' === $page ) {
		$total             = count( ilh_doctors() );
		$props['docs']     = ilh_cards( $content['homeDoctors'] );
		$props['docsText'] = 'Все ' . $total . ' ' . ilh_plural( $total, 'врач', 'врача', 'врачей' );
		$props['book']     = ilh_booking( $content );
	} elseif ( 'doctors' === $page ) {
		$props['cat']  = ilh_catalog();
		$props['demo'] = $demo;
	} elseif ( 'doctor' === $page ) {
		$id               = ilh_requested_doctor();
		$props['doc']     = ilh_doctor_page( $id );
		$props['similar'] = ilh_similar( ilh_doctor( $id ) );
		$props['demo']    = $demo;
	} elseif ( 'scan' === $page ) {
		$props['docs'] = ilh_cards( $content['scanDocs']['ids'] );
	} elseif ( 'prices' === $page ) {
		$props['prices'] = ilh_prices_props();
	}
	return $props;
}

/** HTML of a page, rendered by the templates generated from the site (inc/templates.php). */
function ilh_render( $page, $props ) {
	require_once ILH_DIR . 'inc/runtime.php';
	try {
		$GLOBALS['bb_imports'] = array();
		$modules               = require ILH_DIR . 'inc/templates.php';
		$renderer              = new BB_Renderer();
		$renderer->push( '<!--[-->' );
		$modules[ ilh_pages()[ $page ]['component'] ]( $renderer, $props );
		$renderer->push( '<!--]-->' );
		return $renderer->out;
	} catch ( Throwable $e ) {
		// The browser part builds the page itself when the markup is missing.
		error_log( 'ИмиджЛаб, новые страницы: ' . $e->getMessage() . ' in ' . $e->getFile() . ':' . $e->getLine() ); // phpcs:ignore WordPress.PHP.DevelopmentFunctions
		return '';
	}
}

/* Plugins of the old site that print their own markup into every page and have nothing to do on these. */
add_action(
	'template_redirect',
	static function () {
		if ( ! ilh_page() ) {
			return;
		}
		remove_action( 'wp_head', 'highslide_head' );
		remove_action( 'wp_footer', 'cr_style_hook', 99 );
		remove_action( 'wp_footer', 'cr_style_hook2', 99 );
	}
);
