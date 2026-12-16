<?php
/**
 * Removing the plugin deletes the edited home page content and the display setting.
 *
 * @package IlabHome
 */

defined( 'WP_UNINSTALL_PLUGIN' ) || exit;

delete_option( 'ilab_home_content' );
delete_option( 'ilab_home_settings' );
