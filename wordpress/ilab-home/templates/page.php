<?php
/**
 * A new page (home, «Специалисты», a doctor, «МРТ и КТ», «Услуги и цены»): a whole document of its own, so the old theme's header and footer stay out.
 * wp_head() and wp_footer() still run: the SEO plugin's title and meta tags, counters and the admin bar.
 *
 * @package IlabHome
 */

defined( 'ABSPATH' ) || exit;

$ilh_page  = ilh_page();
$ilh_props = ilh_props( $ilh_page );
$ilh_html  = ilh_render( $ilh_page, $ilh_props );
$ilh_code  = ( ilh_booking_shown() ? ilh_booking_set()['script'] . "\n" : '' ) . ilh_content()['footerCode'];
?><!doctype html>
<html <?php language_attributes(); ?>>
<head>
<meta charset="<?php bloginfo( 'charset' ); ?>">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content">
<meta name="theme-color" content="#ffffff">
<script>
/* The version for the visually impaired is set before the first paint (app/Shell.svelte has its panel). */
try{var s=JSON.parse(localStorage.getItem('ilab-vision')||'null');if(s){var r=document.documentElement;r.dataset.vi='on';for(var k in s)r.setAttribute('data-vi-'+k,s[k])}}catch(e){}
</script>
<noscript><style>.c-body .c-fold .c-fold__in { grid-template-rows: 1fr !important; visibility: visible !important; }</style></noscript>
<?php wp_head(); ?>
</head>
<body <?php body_class( 'c-body' ); ?> data-page="<?php echo esc_attr( $ilh_page ); ?>">
<?php wp_body_open(); ?>
<div id="ilab-home"><?php echo $ilh_html; // phpcs:ignore WordPress.Security.EscapeOutput -- escaped by the generated templates. ?></div>
<script type="application/json" id="ilab-home-data"><?php echo wp_json_encode( $ilh_props, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP ); ?></script>
<?php wp_footer(); ?>
<?php echo $ilh_code; // phpcs:ignore WordPress.Security.EscapeOutput -- the site's own widget code, saved by an administrator. ?>
</body>
</html>
