// The price lists for the WordPress version of «Услуги и цены» (repo/wordpress/build.mjs turns this into the plugin's data/prices.json):
// the same departments, sections and prices as on /ceny.html, with the icon and the link of each department.
import type { APIRoute } from 'astro';
import { priceDepts, LABS_ID } from '../site/prices-data';
import { deptIconHref } from '../site/services-data';
import { wpDept } from '../site/wp-links';

export const GET: APIRoute = async () => {
  // wordpress/build.mjs drops the icons that have no file.
  const depts = priceDepts().map((d) => ({ id: d.id, name: d.name, icon: deptIconHref(d.id), href: wpDept(d.id), sections: d.sections }));
  return new Response(JSON.stringify({ labsId: LABS_ID, depts }), { headers: { 'Content-Type': 'application/json' } });
};
