<script>
	import { u } from '#lib/url.js';
	import Icon from '#lib/components/Icon.svelte';
	import { scans } from '#lib/data/site.js';
	import { openBooking } from '#lib/state.svelte.js';

	let kind = $state('mrt');
	let idx = $state(0);
	const list = $derived(scans[kind]);
	const item = $derived(list[Math.min(idx, list.length - 1)]);
	const zone = $derived(item.id);
	const pageHref = $derived(kind === 'mrt' ? '/magnitno-rezonansnaya-tomografiya.html' : '/kompyuternaya-tomografiya.html');

	function setKind(k) {
		const id = item.id;
		kind = k;
		const i = scans[k].findIndex((s) => s.id === id);
		idx = i >= 0 ? i : 0;
	}

	const vertebrae = Array.from({ length: 13 }, (_, i) => 118 + i * 13.5);
</script>

<section class="section scans" id="mrt-kt">
	<div class="container">
		<div class="section-head">
			<div>
				<p class="tag">Диагностический центр</p>
				<h2 class="section-title">МРТ и КТ — выберите, что нужно обследовать</h2>
				<p class="section-lead">Цена и длительность — сразу. Запись онлайн или по телефону.</p>
			</div>
			<div class="pills switch" role="tablist" aria-label="Вид исследования">
				<button class="pill" role="tab" aria-selected={kind === 'mrt'} onclick={() => setKind('mrt')}>МРТ 1,5 Тл</button>
				<button class="pill" role="tab" aria-selected={kind === 'kt'} onclick={() => setKind('kt')}>КТ</button>
			</div>
		</div>

		<div class="layout">
			<ul class="list" role="listbox" aria-label="Исследования">
				{#each list as s, i (kind + s.id)}
					<li>
						<button role="option" aria-selected={i === idx} class:on={i === idx} onclick={() => (idx = i)}>
							<span class="lt">{s.title}{#if s.sub}<small> · {s.sub}</small>{/if}</span>
							<span class="lp">{s.price} ₽</span>
						</button>
					</li>
				{/each}
			</ul>

			<div class="figure" aria-hidden="true">
				<div class="halo"></div>
				<svg viewBox="0 0 240 520" class="body" data-zone={zone}>
					<defs>
						<linearGradient id="skin" x1="0" y1="0" x2="0" y2="1">
							<stop offset="0" stop-color="#e3f0fa" />
							<stop offset="1" stop-color="#cfe4f5" />
						</linearGradient>
						<filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
							<feGaussianBlur stdDeviation="5" result="b" />
							<feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
						</filter>
					</defs>
					<!-- силуэт из «капсул» -->
					<g fill="url(#skin)">
						<circle cx="120" cy="56" r="36" />
						<rect x="107" y="88" width="26" height="26" rx="10" />
						<rect x="70" y="108" width="100" height="176" rx="44" />
						<rect x="30" y="116" width="30" height="176" rx="15" transform="rotate(9 45 116)" />
						<rect x="180" y="116" width="30" height="176" rx="15" transform="rotate(-9 195 116)" />
						<rect x="78" y="262" width="38" height="226" rx="19" />
						<rect x="124" y="262" width="38" height="226" rx="19" />
					</g>

					<!-- зоны -->
					<g class="z z-head">
						<ellipse cx="120" cy="50" rx="25" ry="22" />
					</g>
					<g class="z z-spine">
						{#each vertebrae as y (y)}
							<rect x="113" y={y} width="14" height="9" rx="4" />
						{/each}
					</g>
					<g class="z z-vessels">
						<path d="M120 96 V250 M120 250 L97 300 V470 M120 250 L143 300 V470 M120 130 L80 150 L58 280 M120 130 L160 150 L182 280 M112 96 V70 M128 96 V70" class="line" />
					</g>
					<g class="z z-abdomen">
						<ellipse cx="120" cy="222" rx="34" ry="30" />
					</g>
					<g class="z z-soft">
						<rect x="30" y="160" width="30" height="110" rx="15" transform="rotate(9 45 116)" />
						<rect x="124" y="300" width="38" height="120" rx="19" />
					</g>
					<g class="z z-joints">
						<circle cx="80" cy="128" r="11" />
						<circle cx="160" cy="128" r="11" />
						<circle cx="97" cy="384" r="12" />
						<circle cx="143" cy="384" r="12" />
						<circle cx="45" cy="206" r="9" />
						<circle cx="195" cy="206" r="9" />
					</g>
					<g class="z z-bones">
						<path d="M97 280 V375 M97 395 V478 M143 280 V375 M143 395 V478 M45 130 V196 M48 216 L54 282 M195 130 V196 M192 216 L186 282" class="line thick" />
					</g>

					<!-- линия сканирования -->
					<rect class="scanline" x="10" y="0" width="220" height="3" rx="1.5" />
				</svg>
			</div>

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
</section>

<style>
	.scans {
		background: linear-gradient(180deg, #fff, var(--bg) 30%, var(--bg));
	}
	.layout {
		display: grid;
		grid-template-columns: 320px minmax(220px, 1fr) 380px;
		gap: 32px;
		align-items: center;
	}
	.list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 6px;
	}
	.list button {
		width: 100%;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		text-align: left;
		background: transparent;
		border: 1.5px solid transparent;
		border-radius: 14px;
		padding: 12px 14px;
		transition: all 0.2s var(--ease);
	}
	.list button:hover {
		background: #fff;
	}
	.list button.on {
		background: #fff;
		border-color: var(--blue);
		box-shadow: var(--shadow);
	}
	.lt {
		font-weight: 650;
		color: var(--ink);
		font-size: 15px;
		line-height: 1.3;
	}
	.lt small {
		color: var(--muted);
		font-weight: 500;
	}
	.lp {
		font-weight: 750;
		font-size: 14px;
		color: var(--blue-700);
		white-space: nowrap;
	}

	.figure {
		position: relative;
		display: grid;
		place-items: center;
		height: 500px;
		overflow: hidden;
	}
	.halo {
		position: absolute;
		width: 340px;
		height: 340px;
		border-radius: 50%;
		background: radial-gradient(circle, #fff 0%, rgba(255, 255, 255, 0) 70%);
	}
	.body {
		position: relative;
		height: 470px;
		width: auto;
		aspect-ratio: 240 / 520;
		overflow: visible;
	}
	.z {
		fill: #b9d7ee;
		stroke: none;
		opacity: 0.55;
		transition: opacity 0.35s, fill 0.35s;
	}
	.z .line {
		fill: none;
		stroke: #a9cbe6;
		stroke-width: 3;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.z .thick {
		stroke-width: 5;
	}
	.z .detail {
		fill: none;
		stroke: #fff;
		stroke-width: 2;
		stroke-linecap: round;
		opacity: 0.8;
	}
	.body[data-zone='head'] .z-head,
	.body[data-zone='spine'] .z-spine,
	.body[data-zone='vessels'] .z-vessels,
	.body[data-zone='abdomen'] .z-abdomen,
	.body[data-zone='soft'] .z-soft,
	.body[data-zone='joints'] .z-joints,
	.body[data-zone='bones'] .z-bones {
		fill: var(--orange);
		opacity: 1;
		filter: url(#glow);
		animation: beat 1.8s ease-in-out infinite;
	}
	.body[data-zone='vessels'] .z-vessels .line,
	.body[data-zone='bones'] .z-bones .line {
		stroke: var(--orange);
	}
	@keyframes beat {
		50% {
			opacity: 0.75;
		}
	}
	.scanline {
		fill: var(--blue);
		opacity: 0.35;
		animation: scan 3.6s ease-in-out infinite;
	}
	@keyframes scan {
		0%,
		100% {
			transform: translateY(10px);
		}
		50% {
			transform: translateY(500px);
		}
	}

	.detail-card {
		background: #fff;
		border-radius: var(--r-xl);
		box-shadow: var(--shadow-lg);
		padding: 30px;
		min-height: 360px;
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
		color: var(--blue-600);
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
		.layout {
			grid-template-columns: 300px 1fr;
		}
		.figure {
			display: none;
		}
	}
	@media (max-width: 800px) {
		.layout {
			grid-template-columns: 1fr;
			gap: 16px;
		}
		.list {
			display: flex;
			overflow-x: auto;
			gap: 8px;
			margin-inline: calc(var(--gutter) * -1);
			padding: 4px var(--gutter) 8px;
			scrollbar-width: none;
		}
		.list li {
			flex: none;
		}
		.list button {
			background: #fff;
			border-color: var(--line);
			padding: 10px 14px;
			flex-direction: column;
			align-items: flex-start;
			gap: 2px;
		}
		.lt small {
			display: none;
		}
		.figure {
			display: grid;
			height: 260px;
			margin: -4px 0;
		}
		.body {
			height: 250px;
		}
		.detail-card {
			padding: 22px;
			min-height: 0;
			border-radius: 24px;
		}
		h3 {
			font-size: 22px;
		}
	}
</style>
