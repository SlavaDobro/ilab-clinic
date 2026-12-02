// Анимации главной: появление при скролле, параллакс, счётчики.
// Без библиотек: IntersectionObserver + один rAF на скролл.
// Скрытое начальное состояние задаёт CSS только при классе html.js-motion,
// который ставится в app.html, если пользователь не просил уменьшить движение.
// Без JS или с prefers-reduced-motion весь контент виден сразу.

const motionOn = () => typeof document !== 'undefined' && document.documentElement.classList.contains('js-motion');

let io;
const ioTargets = new WeakMap();

function getObserver() {
	if (io) return io;
	io = new IntersectionObserver(
		(entries) => {
			for (const e of entries) {
				if (!e.isIntersecting) continue;
				const cb = ioTargets.get(e.target);
				io.unobserve(e.target);
				ioTargets.delete(e.target);
				cb?.();
			}
		},
		// срабатывает, когда верх блока поднялся на ~8% над нижним краем экрана
		{ rootMargin: '0px 0px -8% 0px', threshold: 0 }
	);
	return io;
}

function once(node, cb) {
	if (!motionOn() || !('IntersectionObserver' in window)) {
		cb();
		return () => {};
	}
	// Tab или поиск по странице могут привести фокус в ещё не проявившийся блок у самого края —
	// тогда показываем его сразу, чтобы элемент с фокусом не оставался невидимым
	const onFocus = () => {
		if (!ioTargets.has(node)) return;
		ioTargets.delete(node);
		io?.unobserve(node);
		cb();
	};
	node.addEventListener('focusin', onFocus, { once: true });
	ioTargets.set(node, cb);
	getObserver().observe(node);
	return () => {
		node.removeEventListener('focusin', onFocus);
		ioTargets.delete(node);
		io?.unobserve(node);
	};
}

/**
 * Один раз добавляет класс .is-in, когда элемент появляется на экране.
 * Внешний вид — в app.css: [data-reveal] (сам элемент) и [data-stagger] (дети по очереди).
 * @param {HTMLElement} node
 */
export function reveal(node) {
	let timer = 0;
	const stop = once(node, () => {
		node.classList.add('is-in');
		// после самой длинной задержки по очереди снимаем анимацию: новые дети больше не въезжают
		timer = window.setTimeout(() => node.classList.add('is-done'), 2400);
	});
	return {
		destroy() {
			stop();
			clearTimeout(timer);
		}
	};
}

/**
 * Счётчик от 0 до числа в тексте («152», «20+»). Текст в разметке уже итоговый,
 * поэтому без JS и при уменьшенном движении цифры просто стоят на месте.
 * @param {HTMLElement} node
 * @param {{ delay?: number, duration?: number, early?: boolean }} [opts]
 *   early — считать, только если страница только что открылась (первый экран): если скрипты
 *   догрузились поздно и цифры уже видны, не сбрасываем их в ноль.
 */
export function countUp(node, opts = {}) {
	const final = node.textContent ?? '';
	const m = final.match(/^(\d+)(\D*)$/);
	if (!m || !motionOn()) return {};
	if (opts.early && performance.now() > 1200) return {};
	const target = Number(m[1]);
	const suffix = m[2];
	const { delay = 0, duration = 1100 } = opts;
	let raf = 0;
	let timer = 0;
	node.textContent = '0' + suffix;
	// первый экран: считаем по часам страницы, синхронно с CSS-появлением цифр (delay — от открытия)
	const start = opts.early ? (cb) => (cb(), () => {}) : (cb) => once(node, cb);
	const wait = opts.early ? Math.max(0, delay - performance.now()) : delay;
	const stop = start(() => {
		timer = window.setTimeout(() => {
			const t0 = performance.now();
			const tick = (now) => {
				const k = Math.min(1, (now - t0) / duration);
				const eased = 1 - Math.pow(1 - k, 4);
				node.textContent = Math.round(target * eased) + suffix;
				if (k < 1) raf = requestAnimationFrame(tick);
			};
			raf = requestAnimationFrame(tick);
		}, wait);
	});
	return {
		destroy() {
			stop();
			clearTimeout(timer);
			cancelAnimationFrame(raf);
			node.textContent = final;
		}
	};
}

/**
 * Лёгкий параллакс: сдвиг по Y пропорционально прокрутке, пока родительская секция на экране.
 * На узких экранах и при уменьшенном движении выключен.
 * @param {HTMLElement} node
 * @param {{ speed?: number }} [opts] доля прокрутки: 0.2 — фон отстаёт на 20%
 */
export function parallax(node, opts = {}) {
	if (!motionOn() || !matchMedia('(min-width: 900px) and (hover: hover)').matches) return {};
	const speed = opts.speed ?? 0.2;
	const host = node.closest('section') ?? node.parentElement ?? node;
	let raf = 0;
	let visible = true;
	const update = () => {
		raf = 0;
		const r = host.getBoundingClientRect();
		const y = Math.max(0, -r.top) * speed;
		node.style.translate = `0 ${y.toFixed(1)}px`;
	};
	const onScroll = () => {
		if (visible && !raf) raf = requestAnimationFrame(update);
	};
	const vis = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
	vis.observe(host);
	window.addEventListener('scroll', onScroll, { passive: true });
	update();
	return {
		destroy() {
			vis.disconnect();
			window.removeEventListener('scroll', onScroll);
			cancelAnimationFrame(raf);
		}
	};
}
