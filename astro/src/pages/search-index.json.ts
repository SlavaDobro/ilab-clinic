import type { APIRoute } from 'astro';
import { searchIndex } from '../lib/data';

// One static index for the smart search, loaded by the browser on first focus.
// Old WordPress URLs are kept as-is: /slug.html
export const GET: APIRoute = () => {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  const items = searchIndex(base, (d) => `${base}/${d.id}.html`);
  return new Response(JSON.stringify(items), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
};
