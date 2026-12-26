#!/usr/bin/env bash
# Builds the local copy of ilab-clinic.ru from the Duplicator backup (run from repo/, Git Bash). Data stays in Docker volumes.
set -euo pipefail
cd "$(dirname "$0")"
B="../../backup09122026"
DUMPS="$B/dup-installer/dup_descriptors_f0372c4-09084053/db_dumps"
export MSYS_NO_PATHCONV=1
docker compose up -d
W=$(docker compose ps -q wordpress)
until docker compose exec -T wordpress test -f /var/www/html/wp-settings.php; do sleep 2; done
# ./ilab-home is mounted inside wp-content/plugins: never delete that folder as a whole, or the plugin's sources on disk go with it.
for d in plugins themes mu-plugins languages; do
  docker compose exec -T wordpress sh -c "mkdir -p /var/www/html/wp-content/$d && find /var/www/html/wp-content/$d -mindepth 1 -maxdepth 1 ! -name ilab-home -exec rm -rf {} +"
  docker cp "$B/wp-content/$d/." "$W:/var/www/html/wp-content/$d/"
done
docker compose exec -T wordpress sh -c 'mkdir -p /var/www/html/wp-content/uploads && chown -R www-data:www-data /var/www/html/wp-content'
# Database: schema first, then every table dump. Logs and security tables are skipped (not needed to render pages).
{ zcat "$DUMPS"/schema.sql.gz
  for f in "$DUMPS"/zdxqj_*.sql.gz; do
    case "$f" in *wfHits*|*wfLiveTraffic*|*404_to_301_logs*|*aiowps_audit*|*wfFileMods*|*wfKnownFileList*) continue;; esac
    zcat "$f"
  done; } | docker compose exec -T db mariadb -uwordpress -pwordpress wordpress
WP="docker compose run --rm -T --entrypoint php cli -d memory_limit=1024M /usr/local/bin/wp --skip-plugins --skip-themes"
$WP search-replace 'https://test.ilab-clinic.ru' 'http://localhost:8094' --all-tables --skip-columns=guid --quiet
$WP search-replace 'https://ilab-clinic.ru' 'http://localhost:8094' --all-tables --skip-columns=guid --quiet
$WP option update siteurl http://localhost:8094
$WP option update home http://localhost:8094
# Security and mail plugins only get in the way on a local copy.
$WP plugin deactivate wordfence all-in-one-wp-security-and-firewall wp-mail-smtp easy-wp-smtp --quiet || true
$WP user create standadmin stand@localhost.test --role=administrator --user_pass=stand-local-only --quiet || $WP user update standadmin --user_pass=stand-local-only --role=administrator
# Standard WordPress rewrite rules for Apache (the backup has no .htaccess).
docker compose exec -T wordpress sh -c 'printf "%s\n" "# BEGIN WordPress" "RewriteEngine On" "RewriteBase /" "RewriteRule ^index\.php$ - [L]" "RewriteCond %{REQUEST_FILENAME} !-f" "RewriteCond %{REQUEST_FILENAME} !-d" "RewriteRule . /index.php [L]" "# END WordPress" > /var/www/html/.htaccess && chown www-data:www-data /var/www/html/.htaccess'
# With the theme loaded: imidj adds the ".html" addresses of pages (functions.php, html_page_permalink).
docker compose run --rm -T --entrypoint php cli -d memory_limit=1024M /usr/local/bin/wp --skip-plugins rewrite flush || true
# The new home page plugin, mounted from ./ilab-home (built by build.mjs); shown to everybody on the stand.
$WP plugin activate ilab-home --quiet && $WP option update ilab_home_settings '{"mode":"all","doctors":"all","doctor":"all","scan":"all","prices":"all","demo":true}' --format=json --quiet
echo "Stand ready: http://localhost:8094"
