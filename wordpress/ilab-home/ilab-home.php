<?php
/**
 * Plugin Name: ИмиджЛаб: новая главная
 * Description: Новый дизайн главной страницы с правкой всех блоков в админке («Новая главная» в меню). Тема и остальные страницы не меняются; если выключить плагин, вернётся старая главная.
 * Version: 1.0.2
 * Requires at least: 6.0
 * Requires PHP: 8.1
 * Author: ИмиджЛаб
 * Text Domain: ilab-home
 *
 * @package IlabHome
 */

defined( 'ABSPATH' ) || exit;

define( 'ILH_VERSION', '1.0.2' );
define( 'ILH_DIR', plugin_dir_path( __FILE__ ) );
define( 'ILH_URL', plugin_dir_url( __FILE__ ) );

require_once ILH_DIR . 'inc/content.php';
require_once ILH_DIR . 'inc/render.php';
if ( is_admin() ) {
	require_once ILH_DIR . 'inc/schema.php';
	require_once ILH_DIR . 'inc/admin.php';
}

// A fresh install shows the new home page only to the site's editors, until someone switches it on for everybody.
register_activation_hook(
	__FILE__,
	static function () {
		add_option( 'ilab_home_settings', array( 'mode' => 'editors' ) );
	}
);
