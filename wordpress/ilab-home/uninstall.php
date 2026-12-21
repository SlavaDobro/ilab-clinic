<?php
/**
 * Removing the plugin deletes what was edited in it: the home page content, the doctors of «Специалисты» and the display settings.
 *
 * @package IlabHome
 */

defined( 'WP_UNINSTALL_PLUGIN' ) || exit;

delete_option( 'ilab_home_content' );
delete_option( 'ilab_doctors' );
delete_option( 'ilab_home_settings' );
