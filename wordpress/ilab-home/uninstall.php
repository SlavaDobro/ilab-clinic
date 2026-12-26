<?php
/**
 * Removing the plugin deletes what was edited in it: the texts of the pages, the doctors, the prices and the display settings.
 *
 * @package IlabHome
 */

defined( 'WP_UNINSTALL_PLUGIN' ) || exit;

delete_option( 'ilab_home_content' );
delete_option( 'ilab_doctors' );
delete_option( 'ilab_home_settings' );
delete_option( 'ilab_booking' );
delete_option( 'ilab_prices' );
delete_option( 'ilab_home_version' );
