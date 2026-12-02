import { branches } from '#lib/data/site.js';

/** Общее состояние интерфейса: окна, выбранный филиал, режим для слабовидящих */
export const ui = $state({
	booking: false,
	bookingFor: null,
	search: false,
	menu: false,
	branchId: branches[0].id,
	a11y: false
});

export function currentBranch() {
	return branches.find((b) => b.id === ui.branchId) ?? branches[0];
}

/**
 * Открывает окно записи. doctor — { name, href } — если запись к конкретному врачу:
 * тогда в виджете он уже выбран, а пациент выбирает клинику и время.
 */
export function openBooking(doctor = null) {
	ui.menu = false;
	ui.search = false;
	ui.bookingFor = doctor && doctor.href ? { name: doctor.name, href: doctor.href } : null;
	ui.booking = true;
}

export function setBranch(id) {
	ui.branchId = id;
	try {
		localStorage.setItem('ilab-branch', id);
	} catch {}
}

export function toggleA11y() {
	ui.a11y = !ui.a11y;
	document.documentElement.classList.toggle('a11y', ui.a11y);
	try {
		localStorage.setItem('ilab-a11y', ui.a11y ? '1' : '0');
	} catch {}
}

export function restorePrefs() {
	try {
		const b = localStorage.getItem('ilab-branch');
		if (b && branches.some((x) => x.id === b)) ui.branchId = b;
		if (localStorage.getItem('ilab-a11y') === '1') {
			ui.a11y = true;
			document.documentElement.classList.add('a11y');
		}
	} catch {}
}
