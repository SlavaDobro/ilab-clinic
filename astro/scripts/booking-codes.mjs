// Codes of doctors in the clinic's booking system (Инфоклиника) → src/data/booking.json, so that a doctor's page opens his own schedule:
// https://lk.ilab-clinic.ru/reservation?step=datetime&initial=doc&embedded=1&dcode=<code>&department=<dept>
// Reads the same public list the booking page shows to every visitor. Only name, code and department are kept.
// Run: node scripts/booking-codes.mjs [saved-list.json]   (again whenever doctors join or leave)
// The server does not answer from every network: then open the address below in a browser, save the answer and pass the file.
import fs from 'node:fs';
const HOST = 'https://lk.ilab-clinic.ru';
const URL_LIST = `${HOST}/api/reservation/doctors?f=1&onlineMode=0`;
const saved = process.argv[2];
const list = saved ? JSON.parse(fs.readFileSync(saved, 'utf8')) : await (await fetch(URL_LIST, { signal: AbortSignal.timeout(50_000) })).json();
const rows = list.data ?? [];
if (rows.length < 50) throw new Error(`Only ${rows.length} rows: the list has changed, nothing written`);
const norm = (s) => s.toLowerCase().replace(/ё/g, 'е').replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
const doctors = JSON.parse(fs.readFileSync('src/data/doctors.json', 'utf8'));
const byName = new Map(doctors.map((d) => [norm(d.name), d]));
// УЗИ, МРТ and the like are second jobs of many doctors: such a department is taken only when there is no other.
const SIDE = /^(узи|кт|мрт|рентген|терапия$)/i;
const doctorsOut = {}, unknown = new Map();
for (const r of rows.toSorted((a, b) => SIDE.test(a.departmentName) - SIDE.test(b.departmentName))) {
  const d = byName.get(norm(r.name));
  if (!d) { unknown.set(r.name.replace(/\s+/g, ' '), [...(unknown.get(r.name.replace(/\s+/g, ' ')) ?? []), r.departmentName]); continue; }
  doctorsOut[d.id] ??= { code: String(r.dcode), department: String(r.departmentId) };
}
const out = { checked: new Date().toISOString().slice(0, 10), doctors: Object.fromEntries(Object.entries(doctorsOut).sort()), notOnSite: [...unknown].map(([name, departments]) => ({ name, departments })) };
fs.writeFileSync('src/data/booking.json', JSON.stringify(out, null, 1) + '\n');
console.log(`${rows.length} rows, ${Object.keys(doctorsOut).length} doctors matched, ${unknown.size} not on the site:`);
for (const [n, d] of unknown) console.log(`  ${n}: ${d.join(', ')}`);
