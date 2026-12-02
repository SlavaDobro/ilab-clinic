import home from '#lib/data/home.json';

export function load() {
	// Убираем повторы врачей (один врач может быть в нескольких отделениях)
	const unique = new Set();
	for (const g of home.doctorGroups) for (const d of g.doctors) unique.add(d.name);

	return {
		seo: { title: home.title, head: home.head },
		doctorGroups: home.doctorGroups.filter((g) => g.doctors.length),
		doctorsCount: unique.size,
		reviews: home.reviews
	};
}
