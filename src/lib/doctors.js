// На текущем сайте один и тот же врач иногда указан в списке дважды.
// Убираем повторы по адресу страницы врача (или по ФИО, если страницы нет).
export function uniqDoctors(list = []) {
	const seen = new Set();
	return list.filter((d) => {
		const key = d.href || d.name;
		if (seen.has(key)) return false;
		seen.add(key);
		return true;
	});
}
