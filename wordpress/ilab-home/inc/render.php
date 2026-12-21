<?php
/**
 * The new pages on the front end: the home page and «Специалисты» (/specialisty.html).
 * Which visitors get them, their assets and their HTML.
 *
 * @package IlabHome
 */

defined( 'ABSPATH' ) || exit;

/** The pages of the plugin: component of inc/templates.php, browser bundle, <title> and description for search. */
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
			'description' => 'Врачи медицинского центра ИмиджЛаб в Нижнем Новгороде: поиск по специальности, адресу и времени приёма, запись к врачу.',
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

/** Whether this request is «Специалисты» and this visitor gets the new page. */
function ilh_doctors_requested() {
	if ( is_admin() || ilh_pages()['doctors']['path'] !== ilh_request_path() ) {
		return false;
	}
	$editor = current_user_can( 'edit_pages' );
	if ( $editor && isset( $_GET['ilab_home'] ) && 'old' === $_GET['ilab_home'] ) { // phpcs:ignore WordPress.Security.NonceVerification
		return false;
	}
	return 'all' === ilh_settings()['doctors'] || $editor;
}

/**
 * Which new page this request gets: 'home', 'doctors' or ''.
 * A page is shown to everybody or, while it is being checked, only to the site's editors ($settings[<page>] = 'all' | 'editors').
 * Editors can still look at the old home page with ?ilab_home=old.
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
	$editor   = current_user_can( 'edit_pages' );
	$settings = ilh_settings();
	$asked    = isset( $_GET['ilab_home'] ) ? sanitize_key( wp_unslash( $_GET['ilab_home'] ) ) : ''; // phpcs:ignore WordPress.Security.NonceVerification
	if ( $editor && 'old' === $asked ) {
		return $page;
	}
	if ( ilh_pages()['doctors']['path'] === ilh_request_path() ) {
		$page = ilh_doctors_requested() ? 'doctors' : '';
	} elseif ( is_front_page() && ! is_paged() ) {
		$page = 'all' === $settings['mode'] || $editor ? 'home' : '';
	}
	return $page;
}

/*
 * On the clinic's site /specialisty.html is a page that the Page Links To plugin sends on to the specialists of one department
 * (template_redirect, priority 10): while the new page is on, that redirect is skipped. Switching the page off brings it back.
 * Where there is no such page, the address must not end in a 404, nor be sent to a page with a similar name.
 */
add_action(
	'template_redirect',
	static function () {
		if ( 'doctors' === ilh_page() && class_exists( 'CWS_PageLinksTo' ) && CWS_PageLinksTo::get_instance() ) {
			remove_action( 'template_redirect', array( CWS_PageLinksTo::get_instance(), 'template_redirect' ), 10 );
		}
	},
	1
);
add_filter(
	'pre_handle_404',
	static function ( $handled ) {
		return 'doctors' === ilh_page() ? true : $handled;
	}
);
add_filter(
	'redirect_canonical',
	static function ( $to ) {
		return 'doctors' === ilh_page() ? false : $to;
	}
);
add_action(
	'template_redirect',
	static function () {
		if ( 'doctors' === ilh_page() ) {
			status_header( 200 );
		}
	},
	0
);

add_filter(
	'template_include',
	static function ( $template ) {
		return ilh_page() ? ILH_DIR . 'templates/page.php' : $template;
	},
	99
);

/* Title, description and canonical address of «Специалисты»: there is no post for the SEO plugin to take them from. */
function ilh_doctors_meta( $key ) {
	return ilh_pages()['doctors'][ $key ];
}
add_filter(
	'pre_get_document_title',
	static function ( $title ) {
		return 'doctors' === ilh_page() ? ilh_doctors_meta( 'title' ) : $title;
	},
	99
);
add_filter(
	'aioseo_title',
	static function ( $title ) {
		return 'doctors' === ilh_page() ? ilh_doctors_meta( 'title' ) : $title;
	},
	99
);
add_filter(
	'aioseo_description',
	static function ( $text ) {
		return 'doctors' === ilh_page() ? ilh_doctors_meta( 'description' ) : $text;
	},
	99
);
add_filter(
	'aioseo_canonical_url',
	static function ( $url ) {
		return 'doctors' === ilh_page() ? home_url( '/' . ilh_doctors_meta( 'path' ) ) : $url;
	},
	99
);

/* Only the page's own styles and scripts: the old theme's CSS and jQuery plugins would fight the new design. */
add_action(
	'wp_enqueue_scripts',
	static function () {
		$page = ilh_page();
		if ( ! $page ) {
			return;
		}
		$keep = array( 'ilab-home', 'ilab-home-font', 'admin-bar', 'dashicons' );
		foreach ( wp_styles()->queue as $handle ) {
			if ( ! in_array( $handle, $keep, true ) ) {
				wp_dequeue_style( $handle );
			}
		}
		foreach ( wp_scripts()->queue as $handle ) {
			if ( ! in_array( $handle, $keep, true ) ) {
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
		if ( 'doctors' === $page && ! function_exists( 'aioseo' ) ) {
			// Without the SEO plugin nobody else prints the description of a page that has no post.
			printf( '<meta name="description" content="%s">' . "\n", esc_attr( ilh_doctors_meta( 'description' ) ) );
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

/** Properties of the page's component: the site content with pictures as URLs, and the page's own data. */
function ilh_props( $page ) {
	$props = array(
		'd'     => ilh_public( ilh_content() ),
		'media' => untrailingslashit( ILH_URL . 'assets/media' ),
	);
	if ( 'doctors' === $page ) {
		$props['cat'] = ilh_catalog();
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
