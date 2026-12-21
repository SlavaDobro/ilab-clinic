// Doctors catalogue data for the WordPress version (repo/wordpress/build.mjs turns it into the plugin's seed).
// The same list src/pages/specialisty.astro gives DoctorsAsk.svelte. The old WordPress site has no page for some doctors:
// their cards lead to their department's page there instead of a 404.
import type { APIRoute } from 'astro';
import { compactDoctors, DAYS } from '../site/data';
import { doctors, deptById, groups, addresses } from '../lib/data';

export const GET: APIRoute = async () => {
  const byId = new Map(doctors.map((d) => [d.id, d]));
  const list = (await compactDoctors(360)).map((c) => {
    const d = byId.get(c.id)!;
    const dept = d.departments.map((id) => deptById.get(id)?.oldUrl).find(Boolean);
    return { ...c, href: d.hasPage ? c.href : dept ?? c.href };
  });
  const data = {
    list,
    groups,
    addresses: addresses.filter((a) => a.hours || a.id === 'varvarskaya').map((a) => ({ id: a.id, title: a.title })),
    days: DAYS,
  };
  return new Response(JSON.stringify(data), { headers: { 'Content-Type': 'application/json' } });
};
