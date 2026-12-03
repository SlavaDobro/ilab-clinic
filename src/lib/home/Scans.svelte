<script>
	import { u } from '#lib/url.js';
	import Icon from '#lib/components/Icon.svelte';
	import { scans } from '#lib/data/site.js';
	import { openBooking } from '#lib/state.svelte.js';
	import spin from '#lib/data/spin.json';
	import { reveal } from '#lib/motion.js';

	// Кадры отрендерены в Blender на анатомической модели Z-Anatomy (CC BY-SA 4.0),
	// исходник: blender/ilab-anatomy-lite.blend. Для каждой зоны — 36 ракурсов облёта (спрайт 6×6)
	// и отдельный крупный кадр анфас. ring — высота кольца сканера над полом, м.
	const ZONES = {
		head: { label: 'Головной мозг', ring: 1.621 },
		vessels: { label: 'Сосуды', ring: 1.287 },
		spine: { label: 'Позвоночник', ring: 1.314 },
		soft: { label: 'Мягкие ткани', ring: 0.66 },
		abdomen: { label: 'Брюшная полость', ring: 0.985 },
		bones: { label: 'Кости', ring: 0.657 },
		joints: { label: 'Суставы', ring: 0.433 }
	};
	const N = spin.frames;
	const COLS = spin.cols;
	const ROWS = spin.rows;
	// положение кольца на экране (в % высоты кадра) — по двум известным точкам проекции
	const ringY = (z) => 13.7 + (1.621 - z) * 47.5;

	let kind = $state('mrt');
	let idx = $state(0);
	let pulse = $state(0);
	let fi = $state(0); // текущий ракурс 0..N-1
	let dragging = $state(false);
	let touched = $state(false);
	let loaded = $state({});
	let prevZone = $state(null);
	const pending = {};

	const list = $derived(scans[kind]);
	const item = $derived(list[Math.min(idx, list.length - 1)]);
	const zone = $derived(item.id);
	const hot = $derived(spin.hot[fi]);
	const deg = $derived(Math.round((fi * 360) / N));
	const pageHref = $derived(kind === 'mrt' ? '/magnitno-rezonansnaya-tomografiya.html' : '/kompyuternaya-tomografiya.html');

	const spriteUrl = (z) => u('/img/scan/spin/' + z + '.webp');
	const pos = (i) => ((i % COLS) / (COLS - 1)) * 100 + '% ' + (Math.floor(i / COLS) / (ROWS - 1)) * 100 + '%';
	const mod = (a, n) => ((a % n) + n) % n;

	function ensure(z) {
		if (!pending[z]) {
			pending[z] = new Promise((res) => {
				const im = new Image();
				im.onload = () => {
					loaded[z] = true;
					res(true);
				};
				im.onerror = () => res(false);
				im.src = spriteUrl(z);
			});
		}
		return pending[z];
	}

	// «сканирующая» смена зоны: старый кадр остаётся под новым, пока его проявляет луч
	let last = null;
	let revealTimer;
	$effect(() => {
		const z = zone;
		if (last && last !== z) {
			prevZone = last;
			clearTimeout(revealTimer);
			revealTimer = setTimeout(() => (prevZone = null), 950);
			ensure(z);
		}
		last = z;
	});

	function select(i) {
		idx = i;
		pulse++;
	}

	function setKind(k) {
		const id = item.id;
		kind = k;
		const i = scans[k].findIndex((s) => s.id === id);
		idx = i >= 0 ? i : 0;
		pulse++;
	}

	function pickZone(id) {
		const i = list.findIndex((s) => s.id === id);
		if (i >= 0) return select(i);
		// зоны нет в текущем виде исследования (например, «кости» есть только в КТ)
		const other = kind === 'mrt' ? 'kt' : 'mrt';
		kind = other;
		idx = scans[other].findIndex((s) => s.id === id);
		pulse++;
	}

	// вращение перетаскиванием
	let startX = 0;
	let startFi = 0;
	function down(e) {
		if (e.target.closest('.spot')) return;
		dragging = true;
		startX = e.clientX;
		startFi = fi;
		ensure(zone);
		e.currentTarget.setPointerCapture?.(e.pointerId);
	}
	function move(e) {
		if (!dragging) return;
		if (Math.abs(e.clientX - startX) > 4) touched = true;
		fi = mod(startFi - Math.round((e.clientX - startX) / 9), N);
	}
	function up() {
		dragging = false;
	}
	function key(e) {
		if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
			e.preventDefault();
			ensure(zone);
			touched = true;
			fi = mod(fi + (e.key === 'ArrowRight' ? -1 : 1), N);
		} else if (e.key === 'Home') {
			fi = 0;
		}
	}
</script>

<section class="section scans" id="mrt-kt">
	<div class="container">
		<div class="section-head">
			<div use:reveal data-stagger="head">
				<p class="tag">Диагностический центр</p>
				<h2 class="section-title">МРТ и КТ — выберите, что нужно обследовать</h2>
				<p class="section-lead">Нажмите на исследование или на область тела — покажем цену, длительность и запишем онлайн.</p>
			</div>
		</div>

		<!-- при первом появлении консоль «сканируется» сверху вниз световой линией -->
		<div class="console-wrap" use:reveal>
			<span class="boot-line" aria-hidden="true"></span>
			<div class="console" class:kt={kind === 'kt'}>
				<div class="grid-bg" aria-hidden="true"></div>

				<!-- список -->
				<div class="col-list">
					<div class="switch" role="tablist" aria-label="Вид исследования">
						<button role="tab" class="t-mrt" aria-selected={kind === 'mrt'} onclick={() => setKind('mrt')}><i aria-hidden="true"></i>МРТ <span>1,5 Тл</span></button>
						<button role="tab" class="t-kt" aria-selected={kind === 'kt'} onclick={() => setKind('kt')}><i aria-hidden="true"></i>КТ</button>
					</div>
					<ul class="list" role="listbox" aria-label="Исследования">
						{#each list as s, i (kind + s.id)}
							<li>
								<button role="option" aria-selected={i === idx} class:on={i === idx} onclick={() => select(i)}>
									<span class="dot" aria-hidden="true"></span>
									<span class="lt">{s.title}{#if s.sub}<small>{s.sub}</small>{/if}</span>
									<span class="lp">{s.price} ₽</span>
								</button>
							</li>
						{/each}
					</ul>
				</div>

				<!-- экран сканера -->
				<div class="screen">
					<div class="hud tl" aria-hidden="true">
						<span class="rec"></span> ИмиджЛаб · {kind === 'mrt' ? 'МРТ 1,5 Тл' : 'КТ'}
					</div>
					<div class="hud tr" aria-hidden="true">
						<span>{String(idx + 1).padStart(2, '0')} / {String(list.length).padStart(2, '0')}</span>
						<span class="deg">{String(deg).padStart(3, '0')}°</span>
					</div>
					<span class="corner c1" aria-hidden="true"></span>
					<span class="corner c2" aria-hidden="true"></span>
					<span class="corner c3" aria-hidden="true"></span>
					<span class="corner c4" aria-hidden="true"></span>

					<!-- шкала высоты, как положение стола томографа -->
					<div class="ruler" aria-hidden="true">
						{#each Array(21) as _, t (t)}<span class="tick" class:major={t % 5 === 0} style="top:{t * 5}%"></span>{/each}
						<span class="marker" style="top:{ringY(ZONES[zone].ring)}%">
							<span class="m-val">{Math.round(ZONES[zone].ring * 100)} см</span>
						</span>
					</div>

					<div
						class="frame"
						class:dragging
						role="slider"
						tabindex="0"
						aria-label="Поворот 3D-модели: стрелки влево и вправо"
						aria-valuemin="0"
						aria-valuemax="359"
						aria-valuenow={deg}
						aria-valuetext="{deg} градусов"
						onpointerdown={down}
						onpointermove={move}
						onpointerup={up}
						onpointercancel={up}
						onkeydown={key}
					>
						{#snippet view(z, top)}
							{#if fi === 0 || !loaded[z]}
								<img
									src={u('/img/scan/' + z + '.webp')}
									alt={top ? item.title + ': подсвечена зона «' + ZONES[z].label + '»' : ''}
									width="760"
									height="1000"
									decoding="async"
									draggable="false"
								/>
							{:else}
								<div
									class="sprite"
									style="background-image:url({spriteUrl(z)}); background-size:{COLS * 100}% {ROWS * 100}%; background-position:{pos(fi)}"
								></div>
							{/if}
						{/snippet}

						{#if prevZone}
							<div class="layer">{@render view(prevZone, false)}</div>
						{/if}
						{#key zone}
							<div class="layer" class:reveal={prevZone}>{@render view(zone, true)}</div>
						{/key}
						{#key pulse}<span class="sweep" aria-hidden="true"></span>{/key}

						{#each Object.entries(ZONES) as [z, info] (z)}
							{@const h = hot[z]}
							<button
								class="spot"
								class:on={z === zone}
								class:behind={!h[2]}
								style="left:{h[0]}%; top:{h[1]}%"
								tabindex={h[2] ? 0 : -1}
								onclick={() => pickZone(z)}
								aria-label="Показать: {info.label}"
							>
								<span class="spot-label">{info.label}</span>
							</button>
						{/each}
					</div>

					{#if !touched}
						<p class="hint" aria-hidden="true"><span class="hint-ic">⟷</span> Потяните, чтобы повернуть</p>
					{/if}

					<div class="hud bl" aria-hidden="true">
						<span class="k">Зона</span>
						<span class="v">{ZONES[zone].label}</span>
					</div>
					<p class="credit">
						3D-модель: <a href="https://www.z-anatomy.com" target="_blank" rel="noopener">Z-Anatomy</a>,
						<a href="https://creativecommons.org/licenses/by-sa/4.0/deed.ru" target="_blank" rel="noopener">CC BY-SA 4.0</a>
					</p>
				</div>

				<!-- карточка -->
				<article class="detail-card">
					{#key kind + item.id}
						<div class="dc-in">
							<p class="dc-kind">{kind === 'mrt' ? 'Магнитно-резонансная томография' : 'Компьютерная томография'}</p>
							<h3>{item.title}{#if item.sub}<span> ({item.sub})</span>{/if}</h3>
							<p class="dc-text">{item.text}</p>
							<div class="dc-meta">
								<div>
									<span class="k">Стоимость</span>
									<span class="v price">{item.price} ₽</span>
								</div>
								<div>
									<span class="k">Длительность</span>
									<span class="v"><Icon name="clock" size={18} /> {item.time}</span>
								</div>
							</div>
							<div class="dc-actions">
								<button class="btn btn-primary" onclick={openBooking}>Записаться</button>
								<a class="link-arrow" href={u(pageHref)}>Подробнее <Icon name="arrow" size={16} /></a>
							</div>
						</div>
					{/key}
				</article>
			</div>
		</div>
	</div>
</section>

<style>
	/* ===== Появление консоли: проход сканирующей линии ===== */
	.console-wrap {
		position: relative;
	}
	.boot-line {
		position: absolute;
		z-index: 3;
		left: 2%;
		right: 2%;
		top: 0;
		height: 2px;
		border-radius: 2px;
		background: linear-gradient(90deg, transparent, #3fa9ff 18%, #e6f4ff 50%, #3fa9ff 82%, transparent);
		box-shadow:
			0 0 18px 3px rgba(63, 169, 255, 0.55),
			0 0 60px 10px rgba(63, 169, 255, 0.18);
		opacity: 0;
		pointer-events: none;
	}
	@keyframes scan-open {
		from {
			clip-path: inset(0 0 100% 0 round 36px);
		}
		to {
			clip-path: inset(0 0 0 0 round 36px);
		}
	}
	@keyframes scan-line {
		0% {
			top: 0;
			opacity: 0;
		}
		8%,
		82% {
			opacity: 1;
		}
		100% {
			top: 100%;
			opacity: 0;
		}
	}
	:global(.js-motion) .console-wrap:not(:global(.is-in)) .console {
		clip-path: inset(0 0 100% 0 round 36px);
	}
	/* fill-mode backwards: после прохода clip-path снимается и не срезает тень консоли */
	:global(.js-motion) .console-wrap:global(.is-in) .console {
		animation: scan-open 1.5s cubic-bezier(0.45, 0, 0.15, 1) 120ms backwards;
	}
	:global(.js-motion) .console-wrap:global(.is-in) .boot-line {
		animation: scan-line 1.5s cubic-bezier(0.45, 0, 0.15, 1) 120ms both;
	}
	.console {
		/* МРТ — голубой, КТ — фиолетовый; оранжевый остаётся у записи и выделенной зоны */
		--acc: #3fa9ff;
		--acc-rgb: 63, 169, 255;
		--acc-soft: #8fd0ff;
		--acc-ink: #1f7fcf;
		--scr: #172f42;
		position: relative;
		display: grid;
		grid-template-columns: 300px minmax(300px, 1fr) 360px;
		gap: 24px;
		align-items: stretch;
		padding: 24px;
		border-radius: 36px;
		background: radial-gradient(120% 90% at 50% 40%, #1b3850 0%, var(--scr) 55%, #10273a 100%);
		box-shadow: 0 40px 80px -40px rgba(10, 40, 70, 0.6);
		overflow: clip;
		color: #dbe9f5;
		transition: background 0.4s;
	}
	.console.kt {
		--acc: #a585ff;
		--acc-rgb: 165, 133, 255;
		--acc-soft: #cbb8ff;
		--acc-ink: #6f4fd8;
		--scr: #211d44;
		background: radial-gradient(120% 90% at 50% 40%, #2c2858 0%, var(--scr) 55%, #17142f 100%);
	}
	.grid-bg {
		position: absolute;
		inset: 0;
		background-image:
			linear-gradient(to right, rgba(var(--acc-rgb), 0.07) 1px, transparent 1px),
			linear-gradient(to bottom, rgba(var(--acc-rgb), 0.07) 1px, transparent 1px);
		background-size: 32px 32px;
		mask-image: radial-gradient(ellipse 70% 70% at 50% 50%, #000 20%, transparent 85%);
		pointer-events: none;
	}
	.console > :not(.grid-bg) {
		position: relative;
	}

	/* список */
	.col-list {
		display: flex;
		flex-direction: column;
		gap: 16px;
		padding: 8px 0 8px 4px;
	}
	.switch {
		display: inline-flex;
		align-self: flex-start;
		padding: 4px;
		border-radius: var(--pill);
		background: rgba(255, 255, 255, 0.06);
		border: 1px solid rgba(255, 255, 255, 0.08);
	}
	.switch button {
		border: 0;
		background: none;
		color: #9fb6c9;
		font-weight: 750;
		font-size: 15px;
		padding: 8px 18px;
		border-radius: var(--pill);
		transition: all 0.2s;
	}
	.switch button i {
		display: inline-block;
		width: 8px;
		height: 8px;
		border-radius: 50%;
		margin-right: 8px;
		vertical-align: 1px;
	}
	.t-mrt i {
		background: #3fa9ff;
	}
	.t-kt i {
		background: #a585ff;
	}
	.switch button span {
		font-weight: 600;
		opacity: 0.7;
	}
	.switch button[aria-selected='true'] {
		background: #fff;
		color: var(--acc-ink);
		box-shadow: 0 0 0 3px rgba(var(--acc-rgb), 0.35);
	}
	.list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 4px;
	}
	.list button {
		width: 100%;
		display: grid;
		grid-template-columns: auto 1fr auto;
		align-items: center;
		gap: 12px;
		text-align: left;
		background: transparent;
		border: 1px solid transparent;
		border-radius: 14px;
		padding: 12px 14px;
		color: #dbe9f5;
		transition: all 0.2s var(--ease);
	}
	.list button:hover {
		background: rgba(255, 255, 255, 0.05);
	}
	.list button.on {
		background: rgba(var(--acc-rgb), 0.14);
		border-color: rgba(var(--acc-rgb), 0.6);
	}
	.dot {
		width: 8px;
		height: 8px;
		border-radius: 50%;
		background: #4d7491;
		transition: all 0.2s;
	}
	.on .dot {
		background: var(--acc);
		box-shadow: 0 0 0 4px rgba(var(--acc-rgb), 0.25), 0 0 12px var(--acc);
	}
	.lt {
		display: grid;
		font-weight: 650;
		font-size: 15px;
		line-height: 1.3;
		color: #fff;
	}
	.lt small {
		font-weight: 500;
		font-size: 12px;
		color: #8ea7bb;
	}
	.lp {
		font-weight: 750;
		font-size: 14px;
		color: #9fb6c9;
		white-space: nowrap;
	}
	.on .lp {
		color: var(--acc-soft);
	}

	/* экран */
	.screen {
		position: relative;
		min-height: 560px;
		display: grid;
		place-items: center;
	}
	.frame {
		position: relative;
		height: 580px;
		max-width: 100%;
		aspect-ratio: 760 / 1000;
	}
	.frame {
		cursor: grab;
		touch-action: pan-y;
		outline: none;
	}
	.frame.dragging {
		cursor: grabbing;
	}
	.frame:focus-visible {
		box-shadow: 0 0 0 2px rgba(var(--acc-rgb), 0.5);
		border-radius: 18px;
	}
	.layer {
		position: absolute;
		inset: 0;
		-webkit-mask-image: linear-gradient(to right, transparent, #000 14%, #000 86%, transparent);
		mask-image: linear-gradient(to right, transparent, #000 14%, #000 86%, transparent);
	}
	.layer.reveal {
		animation: reveal 0.9s cubic-bezier(0.4, 0, 0.2, 1) both;
	}
	@keyframes reveal {
		from {
			clip-path: inset(0 0 100% 0);
		}
		to {
			clip-path: inset(0 0 0 0);
		}
	}
	.layer img,
	.sprite {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: contain;
		user-select: none;
		-webkit-user-drag: none;
		pointer-events: none;
	}
	.sprite {
		background-repeat: no-repeat;
	}
	.sweep {
		position: absolute;
		left: 8%;
		right: 8%;
		top: 0;
		height: 2px;
		background: linear-gradient(90deg, transparent, var(--acc-soft), #fff, var(--acc-soft), transparent);
		box-shadow: 0 0 18px 4px rgba(var(--acc-rgb), 0.45);
		opacity: 0;
		animation: sweep 0.9s cubic-bezier(0.4, 0, 0.2, 1) forwards;
		pointer-events: none;
	}
	@keyframes sweep {
		0% {
			top: 0;
			opacity: 0;
		}
		10% {
			opacity: 1;
		}
		90% {
			opacity: 1;
		}
		100% {
			top: 100%;
			opacity: 0;
		}
	}
	.spot {
		position: absolute;
		width: 26px;
		height: 26px;
		margin: -13px 0 0 -13px;
		border-radius: 50%;
		border: 0;
		padding: 0;
		background: transparent;
		cursor: pointer;
		z-index: 2;
	}
	.spot::before,
	.spot::after {
		content: '';
		position: absolute;
		inset: 8px;
		border-radius: 50%;
		background: var(--acc-soft);
		box-shadow: 0 0 10px var(--acc-soft);
		transition: background 0.2s;
	}
	.spot::after {
		inset: 0;
		background: transparent;
		border: 1.5px solid rgba(var(--acc-rgb), 0.6);
		box-shadow: none;
		animation: ping 2.4s ease-out infinite;
	}
	.spot {
		transition: left 0.12s linear, top 0.12s linear, opacity 0.2s;
	}
	.spot.behind {
		opacity: 0;
		pointer-events: none;
	}
	.dragging .spot {
		transition: opacity 0.2s;
	}
	.spot.on::before {
		background: #fff;
		box-shadow: 0 0 12px #fff;
	}
	.spot.on::after {
		border-color: rgba(255, 180, 120, 0.9);
	}
	@keyframes ping {
		0% {
			transform: scale(0.6);
			opacity: 1;
		}
		100% {
			transform: scale(1.6);
			opacity: 0;
		}
	}
	.spot-label {
		position: absolute;
		left: calc(100% + 6px);
		top: 50%;
		transform: translateY(-50%);
		white-space: nowrap;
		font-size: 12px;
		font-weight: 700;
		color: #fff;
		background: rgba(10, 28, 42, 0.85);
		border: 1px solid rgba(var(--acc-rgb), 0.35);
		padding: 3px 9px;
		border-radius: var(--pill);
		opacity: 0;
		pointer-events: none;
		transition: opacity 0.2s;
	}
	.spot:hover .spot-label,
	.spot:focus-visible .spot-label {
		opacity: 1;
	}
	.hud {
		position: absolute;
		z-index: 3;
		font-size: 12px;
		font-weight: 700;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: #8ea7bb;
		font-variant-numeric: tabular-nums;
	}
	.tl {
		top: 10px;
		left: 14px;
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.rec {
		width: 7px;
		height: 7px;
		border-radius: 50%;
		background: var(--acc);
		box-shadow: 0 0 8px var(--acc);
		animation: blink 1.6s infinite;
	}
	@keyframes blink {
		50% {
			opacity: 0.25;
		}
	}
	.tr {
		top: 10px;
		right: 14px;
		display: flex;
		gap: 12px;
	}
	.deg {
		color: var(--acc-soft);
		min-width: 3.2em;
		text-align: right;
	}
	.ruler {
		position: absolute;
		left: 18px;
		top: 50%;
		transform: translateY(-50%);
		height: 580px;
		width: 18px;
		border-left: 1px solid rgba(var(--acc-rgb), 0.3);
		z-index: 2;
		pointer-events: none;
	}
	.tick {
		position: absolute;
		left: 0;
		width: 6px;
		height: 1px;
		background: rgba(var(--acc-rgb), 0.35);
	}
	.tick.major {
		width: 12px;
		background: rgba(var(--acc-rgb), 0.6);
	}
	.marker {
		position: absolute;
		left: -5px;
		width: 10px;
		height: 10px;
		margin-top: -5px;
		border-radius: 50%;
		background: var(--orange);
		box-shadow: 0 0 0 4px rgba(240, 124, 50, 0.25), 0 0 14px var(--orange);
		transition: top 0.9s cubic-bezier(0.4, 0, 0.2, 1);
	}
	.m-val {
		position: absolute;
		left: 18px;
		top: 50%;
		transform: translateY(-50%);
		white-space: nowrap;
		font-size: 11px;
		font-weight: 750;
		color: #ffb98a;
		letter-spacing: 0.04em;
		font-variant-numeric: tabular-nums;
	}
	.hint {
		position: absolute;
		left: 50%;
		bottom: 34px;
		transform: translateX(-50%);
		z-index: 3;
		display: flex;
		align-items: center;
		gap: 8px;
		font-size: 12px;
		font-weight: 700;
		color: #cfe3f2;
		background: rgba(10, 28, 42, 0.7);
		border: 1px solid rgba(var(--acc-rgb), 0.3);
		padding: 6px 12px;
		border-radius: var(--pill);
		pointer-events: none;
		white-space: nowrap;
		animation: nudge 2.4s ease-in-out infinite;
	}
	.hint-ic {
		font-size: 15px;
		color: var(--acc-soft);
	}
	@keyframes nudge {
		50% {
			transform: translateX(calc(-50% + 6px));
		}
	}
	.bl {
		left: 14px;
		bottom: 10px;
		display: grid;
		gap: 2px;
	}
	.bl .v {
		font-size: 16px;
		letter-spacing: 0.02em;
		text-transform: none;
		color: #ffb98a;
	}
	.credit {
		position: absolute;
		right: 14px;
		bottom: 10px;
		z-index: 3;
		font-size: 11px;
		color: #6f8aa0;
	}
	.credit a {
		color: #8ea7bb;
	}
	.corner {
		position: absolute;
		width: 22px;
		height: 22px;
		border-color: rgba(var(--acc-rgb), 0.55);
		border-style: solid;
		border-width: 0;
		pointer-events: none;
	}
	.c1 {
		top: 0;
		left: 0;
		border-top-width: 2px;
		border-left-width: 2px;
		border-top-left-radius: 10px;
	}
	.c2 {
		top: 0;
		right: 0;
		border-top-width: 2px;
		border-right-width: 2px;
		border-top-right-radius: 10px;
	}
	.c3 {
		bottom: 0;
		left: 0;
		border-bottom-width: 2px;
		border-left-width: 2px;
		border-bottom-left-radius: 10px;
	}
	.c4 {
		bottom: 0;
		right: 0;
		border-bottom-width: 2px;
		border-right-width: 2px;
		border-bottom-right-radius: 10px;
	}

	/* карточка */
	.detail-card {
		align-self: center;
		background: #fff;
		border-top: 6px solid var(--acc);
		color: var(--text);
		border-radius: 28px;
		padding: 30px;
		box-shadow: 0 30px 60px -30px rgba(0, 0, 0, 0.5);
	}
	.dc-in {
		animation: fadein 0.35s var(--ease);
	}
	@keyframes fadein {
		from {
			opacity: 0;
			transform: translateY(6px);
		}
	}
	.dc-kind {
		font-size: 13px;
		font-weight: 700;
		color: var(--acc-ink);
		text-transform: uppercase;
		letter-spacing: 0.05em;
	}
	h3 {
		font-size: 26px;
		margin: 8px 0 12px;
	}
	h3 span {
		color: var(--muted);
		font-weight: 600;
		font-size: 20px;
	}
	.dc-text {
		color: var(--muted);
		font-size: 16px;
		line-height: 1.6;
	}
	.dc-meta {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 12px;
		margin: 22px 0;
	}
	.dc-meta > div {
		background: var(--bg);
		border-radius: 16px;
		padding: 12px 16px;
		display: grid;
		gap: 2px;
	}
	.k {
		font-size: 13px;
		color: var(--muted);
	}
	.v {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		font-weight: 750;
		color: var(--ink);
		font-size: 17px;
	}
	.price {
		font-size: 24px;
		letter-spacing: -0.02em;
	}
	.dc-actions {
		display: flex;
		align-items: center;
		gap: 20px;
		flex-wrap: wrap;
	}

	@media (max-width: 1180px) {
		.console {
			grid-template-columns: 280px minmax(0, 1fr);
		}
		.detail-card {
			grid-column: 1 / -1;
		}
		.screen {
			min-height: 520px;
		}
	}
	@media (max-width: 760px) {
		.console {
			grid-template-columns: minmax(0, 1fr);
			padding: 16px;
			border-radius: 28px;
			gap: 12px;
		}
		.col-list {
			padding: 4px 0 0;
		}
		.list {
			display: flex;
			overflow-x: auto;
			gap: 8px;
			margin-inline: -16px;
			padding: 0 16px 6px;
			scrollbar-width: none;
		}
		.list li {
			flex: none;
		}
		.list button {
			border-color: rgba(255, 255, 255, 0.1);
			padding: 10px 14px;
		}
		.lt small {
			display: none;
		}
		.screen {
			min-height: 0;
		}
		.frame {
			height: 340px;
		}
		.ruler {
			height: 340px;
			left: 6px;
		}
		.m-val,
		.hud.bl,
		.tr > span:first-child {
			display: none;
		}
		.hud {
			font-size: 11px;
		}
		.hint {
			bottom: 28px;
		}
		.credit {
			left: 0;
			right: 0;
			bottom: 4px;
			text-align: center;
			font-size: 10px;
		}
		.spot-label {
			display: none;
		}
		/* точка остаётся маленькой, а область касания — 44px */
		.spot {
			width: 44px;
			height: 44px;
			margin: -22px 0 0 -22px;
		}
		.spot::before {
			inset: 17px;
		}
		.spot::after {
			inset: 9px;
		}
		.switch button {
			min-height: 44px;
		}
		.credit a {
			display: inline-block;
			padding-block: 6px;
		}
		.detail-card {
			padding: 20px;
			border-radius: 22px;
		}
		.dc-meta {
			margin: 16px 0;
		}
		.dc-actions .btn {
			flex: 1;
		}
		.dc-actions .link-arrow {
			min-height: 44px;
		}
		h3 {
			font-size: 22px;
		}
	}
</style>
