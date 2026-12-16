<?php
/**
 * The new home page on the front end: which visitors get it, its assets and its HTML.
 *
 * @package IlabHome
 */

defined( 'ABSPATH' ) || exit;

/** Whether this request gets the new home page. Editors can still look at the old one with ?ilab_home=old. */
function ilh_active() {
	static $active = null;
	if ( null !== $active ) {
		return $active;
	}
	$active = false;
	if ( ! is_front_page() || is_paged() || is_feed() || is_customize_preview() ) {
		return $active;
	}
	$editor = current_user_can( 'edit_pages' );
	$asked  = isset( $_GET['ilab_home'] ) ? sanitize_key( wp_unslash( $_GET['ilab_home'] ) ) : ''; // phpcs:ignore WordPress.Security.NonceVerification
	if ( $editor && 'old' === $asked ) {
		return $active;
	}
	$active = 'all' === ilh_settings()['mode'] || $editor;
	return $active;
}

add_filter(
	'template_include',
	static function ( $template ) {
		return ilh_active() ? ILH_DIR . 'templates/front-page.php' : $template;
	},
	99
);

/* Only the page's own styles and scripts: the old theme's CSS and jQuery plugins would fight the new design. */
add_action(
	'wp_enqueue_scripts',
	static function () {
		if ( ! ilh_active() ) {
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
		wp_enqueue_style( 'ilab-home-font', 'https://fonts.googleapis.com/css2?family=Onest:wght@400..700&display=swap', array(), null ); // phpcs:ignore WordPress.WP.EnqueuedResourceParameters.MissingVersion
		wp_enqueue_style( 'ilab-home', ILH_URL . 'assets/app.css', array(), ILH_VERSION . '-' . filemtime( ILH_DIR . 'assets/app.css' ) );
		wp_enqueue_script( 'ilab-home', ILH_URL . 'assets/app.js', array(), ILH_VERSION . '-' . filemtime( ILH_DIR . 'assets/app.js' ), array( 'in_footer' => true, 'strategy' => 'defer' ) );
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
		if ( ! ilh_active() ) {
			return;
		}
		echo '<link rel="preconnect" href="https://fonts.googleapis.com">' . "\n";
		echo '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>' . "\n";
		// The banner's first photo is the largest thing on the first screen.
		$first = ilh_public( ilh_content() )['slides'][0] ?? null;
		if ( $first && ! empty( $first['src'] ) ) {
			printf( '<link rel="preload" as="image" href="%s" media="(min-width: 761px)" fetchpriority="high">' . "\n", esc_url( $first['src'] ) );
		}
	},
	1
);

/** Properties of the page component: the content, with pictures as URLs. */
function ilh_props() {
	return array(
		'd'     => ilh_public( ilh_content() ),
		'media' => untrailingslashit( ILH_URL . 'assets/media' ),
	);
}

/** HTML of the page, rendered by the templates generated from the site (inc/templates.php). */
function ilh_render( $props ) {
	require_once ILH_DIR . 'inc/runtime.php';
	try {
		$GLOBALS['bb_imports'] = array();
		$modules               = require ILH_DIR . 'inc/templates.php';
		$renderer              = new BB_Renderer();
		$renderer->push( '<!--[-->' );
		$modules['HomeApp']( $renderer, $props );
		$renderer->push( '<!--]-->' );
		return $renderer->out;
	} catch ( Throwable $e ) {
		// The browser part builds the page itself when the markup is missing.
		error_log( 'ИмиджЛаб, новая главная: ' . $e->getMessage() . ' in ' . $e->getFile() . ':' . $e->getLine() ); // phpcs:ignore WordPress.PHP.DevelopmentFunctions
		return '';
	}
}

/* Plugins of the old site that print their own markup into every page and have nothing to do on this one. */
add_action(
	'template_redirect',
	static function () {
		if ( ! ilh_active() ) {
			return;
		}
		remove_action( 'wp_head', 'highslide_head' );
		remove_action( 'wp_footer', 'cr_style_hook', 99 );
		remove_action( 'wp_footer', 'cr_style_hook2', 99 );
	}
);
