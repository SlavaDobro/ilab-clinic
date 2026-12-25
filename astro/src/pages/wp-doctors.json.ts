// The doctors for the WordPress version (repo/wordpress/build.mjs turns this into the plugin's seed): the cards of «Специалисты»
// (list), and what the doctors' own pages add to them (pages, by id). Free times are not here: the plugin counts them for the
// day the page is opened (wordpress/ilab-home/inc/schedule.php).
import type { APIRoute } from 'astro';
import { getImage } from 'astro:assets';
import { compactDoctors, bookingHref, DAYS } from '../site/data';
import { wpDept } from '../site/wp-links';
import { doctors, deptById, deptName, doctorPhoto, groups, addresses } from '../lib/data';
import { isHours } from '../lib/schedule';
import { reviewsFor } from '../lib/reviews';
import widgets from '../data/booking-widgets.json';

export const GET: APIRoute = async () => {
  const byId = new Map(doctors.map((d) => [d.id, d]));
  const list = (await compactDoctors(360)).map(({ week, today, at, times, near, clinicRating, reviewsHref, ...c }) => {
    const d = byId.get(c.id)!;
    // The old WordPress site has no page for some doctors: while the new doctor pages are off, their cards lead to their department.
    const dept = d.departments.filter((id) => deptById.get(id)?.oldUrl).map(wpDept)[0];
    return { ...c, href: d.hasPage ? c.href : dept ?? c.href, hasPage: d.hasPage, schedule: d.schedule.filter(isHours) };
  });
  const pages = Object.fromEntries(await Promise.all(doctors.map(async (d) => {
    const img = doctorPhoto(d);
    return [d.id, {
      // The photo on the page is wider than the card's: a second file only where the original has more to show.
      photoLg: img && img.width > 400 ? (await getImage({ src: img, width: Math.min(img.width, 540), format: 'webp', quality: 92 })).src : null,
      departments: d.departments,
      quote: d.quote, bio: d.bio.filter((p) => !/^[«"“]/.test(p)).slice(0, 6),
      education: [...d.education, ...d.schedule.filter((s) => !isHours(s))], accreditation: d.accreditation,
      reviews: reviewsFor(d.id).map((r) => ({ name: r.name, date: r.date, rating: r.rating, text: r.text })),
      reserve: bookingHref(d.id) ?? '', widget: (widgets.doctors as Record<string, string>)[d.id] ?? '',
    }];
  })));
  const used = [...new Set(doctors.flatMap((d) => d.departments))];
  const data = {
    list,
    groups,
    addresses: addresses.filter((a) => a.main).map((a) => ({ id: a.id, title: a.title })),
    days: DAYS,
    departments: used.map((id) => ({ id, title: deptName(id), href: wpDept(id) })),
    pages,
  };
  return new Response(JSON.stringify(data), { headers: { 'Content-Type': 'application/json' } });
};
