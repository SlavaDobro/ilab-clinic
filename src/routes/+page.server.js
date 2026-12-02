import home from '#lib/data/home.json';
import { uniqDoctors } from '#lib/doctors.js';
import allReviews from '#lib/data/reviews.json';

export function load() {
	// Убираем повторы врачей (один врач может быть в нескольких отделениях)
	const unique = new Set();
	for (const g of home.doctorGroups) for (const d of g.doctors) unique.add(d.name);

	return {
		seo: { title: home.title, head: home.head },
		doctorGroups: home.doctorGroups.filter((g) => g.doctors.length).map((g) => ({ ...g, doctors: uniqDoctors(g.doctors) })),
		doctorsCount: unique.size,
		// свежие отзывы с текущей страницы /reviews.html
		reviews: allReviews.slice(0, 8),
		reviewsCount: allReviews.length
	};
}
