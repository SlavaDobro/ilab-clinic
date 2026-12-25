// Checks that inc/schedule.php counts the doctors' weeks and sample times like astro/src/lib/schedule.ts does:
// every doctor of the catalogue, at several moments of three weeks. The stand must be running.
// Usage, from the repository root: node wordpress/tools/schedule-check.mjs
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const { weekOf, nearest } = await import(pathToFileURL(path.join(here, '../../astro/src/lib/schedule.ts')).href);
const { list } = JSON.parse(readFileSync(path.join(here, '../ilab-home/data/doctors.json'), 'utf8'));
const start = Date.now();
const moments = Array.from({ length: 30 }, (_, i) => start + i * 61_234_567); // about 17 hours apart: every hour and weekday
const php = `define('ABSPATH','/'); require '/var/www/html/wp-content/plugins/ilab-home/inc/schedule.php';
$list = json_decode(file_get_contents('/var/www/html/wp-content/plugins/ilab-home/data/doctors.json'), true)['list'];
$out = array();
foreach (array(${moments.join(',')}) as $now) foreach ($list as $d) { $w = ilh_week_of($d['schedule']); $out[] = array($w) + array(1 => ilh_nearest($d['id'], $w, $now)); }
echo json_encode($out);`;
const got = JSON.parse(execFileSync('docker', ['compose', 'exec', '-T', 'wordpress', 'php', '-r', php], { cwd: path.join(here, '..'), maxBuffer: 1 << 28, env: { ...process.env, MSYS_NO_PATHCONV: '1' } }));
let i = 0, bad = 0;
for (const now of moments) for (const d of list) {
  const week = weekOf(d.schedule), want = JSON.stringify([week, nearest(d.id, week, now)]), have = JSON.stringify(got[i++]);
  if (want !== have && bad++ < 3) console.log(d.id, new Date(now).toISOString(), '\n  site:', want, '\n  php: ', have);
}
console.log(bad ? `DIFFERENT: ${bad} of ${i}` : `same: ${i} checks`);
process.exit(bad ? 1 : 0);
