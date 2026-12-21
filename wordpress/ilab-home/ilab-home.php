<?php
/**
 * Plugin Name: ИмиджЛаб: новая главная
 * Description: Новый дизайн главной страницы и страницы «Специалисты» с правкой в админке (пункты «Новая главная» и «Специалисты» в меню). Тема и остальные страницы не меняются; если выключить плагин, вернутся старые страницы.
 * Version: 1.1.0
 * Requires at least: 6.0
 * Requires PHP: 8.1
 * Author: ИмиджЛаб
 * Text Domain: ilab-home
 *
 * @package IlabHome
 */

defined( 'ABSPATH' ) || exit;

define( 'ILH_VERSION', '1.1.0' );
define( 'ILH_DIR', plugin_dir_path( __FILE__ ) );
define( 'ILH_URL', plugin_dir_url( __FILE__ ) );

require_once ILH_DIR . 'inc/content.php';
require_once ILH_DIR . 'inc/render.php';
if ( is_admin() ) {
	require_once ILH_DIR . 'inc/schema.php';
	require_once ILH_DIR . 'inc/admin.php';
	require_once ILH_DIR . 'inc/admin-doctors.php';
}

// A fresh install shows the new pages only to the site's editors, until someone switches them on for everybody.
register_activation_hook(
	__FILE__,
	static function () {
		add_option( 'ilab_home_settings', array( 'mode' => 'editors', 'doctors' => 'editors' ) );
	}
);
