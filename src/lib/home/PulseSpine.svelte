<script>
	// Сквозная линия пульса главной. Выходит из монитора первого экрана, спускается по левому полю
	// и у заголовка каждого раздела делает удар (комплекс PQRST той же формы, что на мониторе).
	// Линия дорисовывается прокруткой; светящаяся головка показывает, где сейчас читатель,
	// а на ударе метка раздела вспыхивает двойным «тук-тук».
	// Узкие экраны: линии нет (нет поля), метка раздела просто вспыхивает при появлении.
	// Уменьшенное движение: линия нарисована целиком и неподвижна, вспышек нет.
	import { ecg, R_PHASE, motionAllowed } from '#lib/ecg.js';

	let { children } = $props();

	let wrap;
	let svgEl;
	let route;
	let trace;
	let glow;
	let head;
	let halo;
	let wide = $state(false);

	const SPAN = 120; // px по вертикали на один удар
	const AMP = 30; // px отклонения R-зубца вправо, к метке раздела
	const GAP = 52; // px от линии до левого края текста
	const CORNER = 24;

	$effect(() => {
		const animate = motionAllowed();
		/** @type {number[]} */ let xs = [];
		/** @type {number[]} */ let ys = [];
		/** @type {number[]} */ let lens = [];
		/** @type {{ len: number, section: Element, fired: boolean }[]} */ let beats = [];
		let total = 1;
		let cur = 0;
		let raf = 0;
		let last = 0;
		let started = false;
		let wideNow = false; // локальная копия: читать $state внутри эффекта нельзя, иначе он перезапустится
		/** @type {IntersectionObserver | null} */ let narrowIO = null;

		const heads = () =>
			[...wrap.querySelectorAll(':scope > section, :scope > * > section')]
				.filter((s) => !s.classList.contains('hero') && !s.classList.contains('quick'))
				.map((section) => ({ section, tag: section.querySelector('.tag') }))
				.filter((x) => x.tag);

		function build() {
			const wr = wrap.getBoundingClientRect();
			const content = wrap.querySelector('.hero .left');
			const monitor = wrap.querySelector('.hero .monitor');
			if (!content || !monitor) return;
			const x0 = Math.round(content.getBoundingClientRect().left - wr.left - GAP);
			wideNow = x0 >= 26;
			wide = wideNow;
			if (!wideNow) return setupNarrow();
			narrowIO?.disconnect();
			narrowIO = null;

			const mr = monitor.getBoundingClientRect();
			const y0 = mr.top - wr.top + mr.height * 0.7; // изолиния монитора
			xs = [0, x0 - CORNER];
			ys = [y0, y0];
			// скруглённый поворот вниз
			for (let a = 15; a <= 90; a += 15) {
				const r = (a * Math.PI) / 180;
				xs.push(x0 - CORNER + CORNER * Math.sin(r));
				ys.push(y0 + CORNER - CORNER * Math.cos(r));
			}
			const peaks = [];
			for (const { section, tag } of heads()) {
				// меряем родителя метки: сама метка может быть сдвинута анимацией появления
				const top = tag.parentElement.getBoundingClientRect().top - wr.top;
				const yb = top + tag.offsetHeight / 2;
				const start = yb - SPAN * R_PHASE;
				if (start <= ys[ys.length - 1] + 4) continue;
				xs.push(x0);
				ys.push(start);
				for (let s = 2; s <= SPAN; s += 2) {
					xs.push(x0 + ecg(s / SPAN) * AMP);
					ys.push(start + s);
				}
				peaks.push({ y: yb, section });
			}
			const lastSection = heads().at(-1)?.section;
			const end = lastSection ? lastSection.getBoundingClientRect().bottom - wr.top - 48 : wr.height - 48;
			xs.push(x0);
			ys.push(Math.max(end, ys[ys.length - 1] + 1));

			lens = [0];
			for (let i = 1; i < xs.length; i++) lens.push(lens[i - 1] + Math.hypot(xs[i] - xs[i - 1], ys[i] - ys[i - 1]));
			total = lens[lens.length - 1];
			const old = beats;
			beats = peaks.map((p) => ({
				len: lenAtY(p.y),
				section: p.section,
				fired: old.find((b) => b.section === p.section)?.fired ?? false
			}));

			const d = 'M' + xs.map((x, i) => `${x.toFixed(1)} ${ys[i].toFixed(1)}`).join('L');
			for (const p of [route, trace, glow]) p.setAttribute('d', d);
			for (const p of [trace, glow]) {
				p.setAttribute('pathLength', String(total));
				p.style.strokeDasharray = `${total} ${total}`;
			}
			svgEl.setAttribute('height', String(Math.ceil(wr.height)));
			if (!animate) cur = total;
			cur = Math.min(cur, total);
			render();
		}

		function lenAtY(y) {
			if (y <= ys[0]) return 0;
			let lo = 0, hi = ys.length - 1;
			if (y >= ys[hi]) return total;
			while (lo < hi) {
				const mid = (lo + hi) >> 1;
				if (ys[mid] < y) lo = mid + 1;
				else hi = mid;
			}
			const dy = ys[lo] - ys[lo - 1];
			return dy <= 0 ? lens[lo] : lens[lo - 1] + ((lens[lo] - lens[lo - 1]) * (y - ys[lo - 1])) / dy;
		}

		function pointAt(len) {
			let lo = 0, hi = lens.length - 1;
			while (lo < hi) {
				const mid = (lo + hi) >> 1;
				if (lens[mid] < len) lo = mid + 1;
				else hi = mid;
			}
			if (lo === 0) return [xs[0], ys[0]];
			const seg = lens[lo] - lens[lo - 1] || 1;
			const k = (len - lens[lo - 1]) / seg;
			return [xs[lo - 1] + (xs[lo] - xs[lo - 1]) * k, ys[lo - 1] + (ys[lo] - ys[lo - 1]) * k];
		}

		function render() {
			const off = String(total - cur);
			trace.style.strokeDashoffset = off;
			glow.style.strokeDashoffset = off;
			if (!animate) return;
			const [x, y] = pointAt(cur);
			head.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
			for (const b of beats) {
				if (cur >= b.len && !b.fired) {
					b.fired = true;
					b.section.classList.add('is-beat');
					halo.animate(
						[
							{ scale: 1, opacity: 0.55 },
							{ scale: 2.6, opacity: 0, offset: 0.4 },
							{ scale: 1, opacity: 0.5, offset: 0.41 },
							{ scale: 2.2, opacity: 0, offset: 0.85 },
							{ scale: 2.2, opacity: 0 }
						],
						{ duration: 1100, easing: 'ease-out' }
					);
				}
			}
		}

		// цель — точка линии на уровне ~62% высоты экрана; головка догоняет её с мягким торможением
		function target() {
			const wr = wrap.getBoundingClientRect();
			return lenAtY(innerHeight * 0.62 - wr.top);
		}
		function tick(now) {
			raf = 0;
			const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
			last = now;
			const t = target();
			cur += (t - cur) * (1 - Math.exp(-dt * 6));
			if (Math.abs(t - cur) < 0.5) {
				cur = t;
				last = 0;
			} else raf = requestAnimationFrame(tick);
			render();
		}
		function kick() {
			if (!animate || !wideNow || !started || raf) return;
			raf = requestAnimationFrame(tick);
		}

		function setupNarrow() {
			if (narrowIO || !animate) return;
			narrowIO = new IntersectionObserver(
				(entries) => {
					for (const e of entries) {
						if (!e.isIntersecting) continue;
						e.target.closest('section')?.classList.add('is-beat');
						narrowIO?.unobserve(e.target);
					}
				},
				{ rootMargin: '0px 0px -30% 0px' }
			);
			for (const { tag } of heads()) narrowIO.observe(tag);
		}

		let pending = 0;
		const rebuild = () => {
			if (pending) return;
			pending = requestAnimationFrame(() => {
				pending = 0;
				build();
				kick();
			});
		};
		const ro = new ResizeObserver(rebuild);
		ro.observe(wrap);
		window.addEventListener('scroll', kick, { passive: true });
		window.addEventListener('resize', rebuild);
		document.fonts?.ready.then(rebuild);

		build();
		// линия начинает рисоваться, когда первый экран уже собрался
		const t0 = setTimeout(() => {
			started = true;
			kick();
		}, 650);

		return () => {
			clearTimeout(t0);
			cancelAnimationFrame(raf);
			cancelAnimationFrame(pending);
			ro.disconnect();
			narrowIO?.disconnect();
			window.removeEventListener('scroll', kick);
			window.removeEventListener('resize', rebuild);
		};
	});
</script>

<div class="pulse-page" bind:this={wrap}>
	{@render children()}
	<svg class="spine" class:on={wide} bind:this={svgEl} width="100%" aria-hidden="true" focusable="false">
		<path class="route" bind:this={route} />
		<path class="glow" bind:this={glow} />
		<path class="trace" bind:this={trace} />
		<g class="head" bind:this={head}>
			<circle class="halo" r="9" bind:this={halo} />
			<circle class="core" r="3.5" />
		</g>
	</svg>
</div>

<style>
	.pulse-page {
		position: relative;
	}
	.spine {
		position: absolute;
		top: 0;
		left: 0;
		z-index: 1;
		overflow: visible;
		pointer-events: none;
		display: none;
	}
	.spine.on {
		display: block;
	}
	path {
		fill: none;
		stroke-linejoin: round;
		stroke-linecap: round;
	}
	/* путь впереди — пунктир, чтобы было видно, куда ведёт линия */
	.route {
		stroke: #c9d8e6;
		stroke-width: 1.25;
		stroke-dasharray: 1 7;
	}
	.glow {
		stroke: rgba(63, 155, 224, 0.16);
		stroke-width: 7;
	}
	.trace {
		stroke: #3b9be0;
		stroke-width: 1.75;
	}
	.halo {
		fill: var(--orange);
		opacity: 0.25;
		transform-box: fill-box;
		transform-origin: center;
	}
	.core {
		fill: var(--orange);
		stroke: #fff;
		stroke-width: 1.5;
	}
	/* без анимаций головка не нужна: линия просто нарисована целиком */
	:global(html:not(.js-motion)) .head {
		display: none;
	}
</style>
