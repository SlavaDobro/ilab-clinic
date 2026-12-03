<script>
	// Живая кардиограмма на первом экране: луч идёт слева направо и стирает перед собой старый след,
	// как на прикроватном мониторе. Canvas 2D, без библиотек. Кадры рисуются, только пока полоса видна,
	// вкладка активна и анимация не остановлена кнопкой. При уменьшенном движении — статичная запись.
	import { ecg, R_PHASE, motionAllowed } from '#lib/ecg.js';

	/** @type {{ onbeat?: () => void }} */
	let { onbeat } = $props();

	let wrap;
	let canvas;
	let paused = $state(false);
	let live = $state(false); // анимация доступна (движение разрешено)
	/** @type {{ schedule: () => void, stop: () => void } | null} */
	let api = null;

	const PERIOD = 1.0; // с на удар — спокойные 60 в минуту
	const GAP = 34; // px стёртой полосы перед лучом
	const TAIL = 260; // px яркого «свежего» следа за лучом

	$effect(() => {
		const ctx = canvas.getContext('2d');
		const animate = motionAllowed();
		live = animate;

		let W = 0, H = 0, dpr = 1, base = 0, amp = 0, speed = 240;
		/** @type {Float32Array} */
		let ys = new Float32Array(0);
		let beam = 0; // позиция луча, px
		let tt = 0; // время записи, с
		let raf = 0;
		let last = 0;
		let visible = true;

		const yAt = (t) => base - ecg((t / PERIOD) % 1) * amp;

		function resize() {
			const r = wrap.getBoundingClientRect();
			dpr = Math.min(2, window.devicePixelRatio || 1);
			W = Math.max(1, Math.round(r.width));
			H = Math.max(1, Math.round(r.height));
			canvas.width = W * dpr;
			canvas.height = H * dpr;
			ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
			// на телефоне — запас сверху, чтобы R-зубец не упирался в шапку
			base = W >= 900 ? H * 0.7 : H * 0.76;
			amp = W >= 900 ? H * 0.56 : H * 0.5;
			// на телефоне луч медленнее, чтобы удары не слипались
			speed = W >= 900 ? 240 : 130;
			ys = new Float32Array(W).fill(NaN);
			beam = 0;
			if (!animate) {
				// статичная запись на всю ширину
				for (let x = 0; x < W; x++) ys[x] = yAt(x / speed + 0.35);
			}
			draw();
		}

		function stroke(from, to, style, width) {
			ctx.beginPath();
			let pen = false;
			for (let x = Math.max(0, Math.floor(from)); x < Math.min(W, to); x++) {
				const y = ys[x];
				const inGap = animate && x > beam && x < beam + GAP;
				if (Number.isNaN(y) || inGap) {
					pen = false;
					continue;
				}
				if (pen) ctx.lineTo(x, y);
				else ctx.moveTo(x, y), (pen = true);
			}
			ctx.strokeStyle = style;
			ctx.lineWidth = width;
			ctx.stroke();
		}

		function draw() {
			ctx.clearRect(0, 0, W, H);
			ctx.lineJoin = 'round';
			ctx.lineCap = 'round';
			// старый след — приглушённый
			stroke(0, W, 'rgba(126, 196, 255, 0.32)', 1.5);
			if (!animate) return;
			// свежий след — свечение и яркая линия с затуханием к хвосту
			const from = beam - TAIL;
			const grad = ctx.createLinearGradient(from, 0, beam, 0);
			grad.addColorStop(0, 'rgba(159, 214, 255, 0)');
			grad.addColorStop(1, 'rgba(159, 214, 255, 1)');
			const glow = ctx.createLinearGradient(from, 0, beam, 0);
			glow.addColorStop(0, 'rgba(63, 169, 255, 0)');
			glow.addColorStop(1, 'rgba(63, 169, 255, 0.22)');
			stroke(from, beam + 1, glow, 7);
			stroke(from, beam + 1, grad, 2);
			// головка луча
			const hx = Math.min(W - 1, Math.floor(beam));
			const hy = ys[hx];
			if (!Number.isNaN(hy)) {
				const halo = ctx.createRadialGradient(hx, hy, 0, hx, hy, 16);
				halo.addColorStop(0, 'rgba(255, 170, 110, 0.9)');
				halo.addColorStop(0.35, 'rgba(240, 124, 50, 0.35)');
				halo.addColorStop(1, 'rgba(240, 124, 50, 0)');
				ctx.fillStyle = halo;
				ctx.fillRect(hx - 16, hy - 16, 32, 32);
				ctx.fillStyle = '#fff';
				ctx.beginPath();
				ctx.arc(hx, hy, 2.4, 0, Math.PI * 2);
				ctx.fill();
			}
		}

		function step(now) {
			raf = 0;
			const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
			last = now;
			const to = beam + speed * dt;
			for (let x = Math.floor(beam) + 1; x <= Math.floor(to); x++) {
				const prev = (tt / PERIOD) % 1;
				tt += 1 / speed;
				const ph = (tt / PERIOD) % 1;
				if (prev < R_PHASE && ph >= R_PHASE) onbeat?.();
				ys[x % W] = yAt(tt);
			}
			beam = to;
			if (beam >= W) {
				beam -= W;
			}
			draw();
			schedule();
		}

		function schedule() {
			if (!animate || paused || !visible || document.hidden || raf) return;
			raf = requestAnimationFrame(step);
		}
		function stop() {
			cancelAnimationFrame(raf);
			raf = 0;
			last = 0;
		}

		const ro = new ResizeObserver(() => resize());
		ro.observe(wrap);
		const io = new IntersectionObserver(([e]) => {
			visible = e.isIntersecting;
			if (visible) schedule();
			else stop();
		});
		io.observe(wrap);
		const onVis = () => (document.hidden ? stop() : schedule());
		document.addEventListener('visibilitychange', onVis);

		api = { schedule, stop };
		resize();
		// луч стартует, когда заголовок уже начал появляться
		const t0 = setTimeout(schedule, animate ? 250 : 0);

		return () => {
			clearTimeout(t0);
			stop();
			ro.disconnect();
			io.disconnect();
			document.removeEventListener('visibilitychange', onVis);
			api = null;
		};
	});

	// кнопка «пауза»: останавливаем или продолжаем цикл отрисовки
	$effect(() => {
		const p = paused;
		if (!api) return;
		if (p) api.stop();
		else api.schedule();
	});
</script>

<div class="monitor" bind:this={wrap}>
	<canvas bind:this={canvas} aria-hidden="true"></canvas>
	{#if live}
		<div class="container ctrl">
			<button
				class="pause"
				aria-label={paused ? 'Запустить анимацию кардиограммы' : 'Остановить анимацию кардиограммы'}
				aria-pressed={paused}
				onclick={() => (paused = !paused)}
			>
				{#if paused}
					<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M5 3.5v9l7-4.5z" fill="currentColor" /></svg>
				{:else}
					<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M4.5 3.5h2.4v9H4.5zM9.1 3.5h2.4v9H9.1z" fill="currentColor" /></svg>
				{/if}
			</button>
		</div>
	{/if}
</div>

<style>
	.monitor {
		position: relative;
		height: 112px;
	}
	canvas {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
	}
	.ctrl {
		position: relative;
		height: 100%;
		display: flex;
		align-items: flex-start;
		justify-content: flex-end;
		padding-top: 10px;
		pointer-events: none;
	}
	.pause {
		pointer-events: auto;
		width: 32px;
		height: 32px;
		border-radius: 50%;
		display: grid;
		place-items: center;
		color: #cfe4f5;
		background: rgba(255, 255, 255, 0.06);
		border: 1px solid rgba(255, 255, 255, 0.16);
		transition:
			background-color 0.15s ease-out,
			color 0.15s ease-out;
	}
	.pause:hover {
		background: rgba(255, 255, 255, 0.14);
		color: #fff;
	}
	/* у кнопки на тёмном фоне — светлое кольцо фокуса */
	.pause:focus-visible {
		outline: 2px solid #9fd6ff;
		outline-offset: 2px;
	}
	@media (max-width: 640px) {
		.monitor {
			height: 92px;
		}
		.ctrl {
			padding-top: 8px;
		}
		.pause {
			width: 44px;
			height: 44px;
		}
	}
</style>
