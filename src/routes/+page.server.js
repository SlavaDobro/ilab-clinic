import home from '#lib/data/home.json';
import { uniqDoctors } from '#lib/doctors.js';

export function load() {
	// Убираем повторы врачей (один врач может быть в нескольких отделениях)
	const unique = new Set();
	for (const g of home.doctorGroups) for (const d of g.doctors) unique.add(d.name);

	return {
		seo: { title: home.title, head: home.head },
		doctorGroups: home.doctorGroups.filter((g) => g.doctors.length).map((g) => ({ ...g, doctors: uniqDoctors(g.doctors) })),
		doctorsCount: unique.size,
		reviews: home.reviews
	};
}
