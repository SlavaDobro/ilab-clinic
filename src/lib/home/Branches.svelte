<script>
	import { u } from '#lib/url.js';
	import Icon from '#lib/components/Icon.svelte';
	import { branches, HOURS, mapLink } from '#lib/data/site.js';
	import { ui, setBranch } from '#lib/state.svelte.js';
	import { reveal } from '#lib/motion.js';

	/** @type {{ title?: boolean }} */
	let { title = true } = $props();

	let selected = $state(ui.branchId);
	const b = $derived(branches.find((x) => x.id === selected) ?? branches[0]);

	// Схема города без сторонних виджетов и рекламы. Положение меток условное.
	const pins = {
		kazanskoe: [500, 238],
		kazanskoe9: [528, 262],
		novaya: [292, 214],
		varvarskaya: [338, 182],
		dolgopolova: [168, 214],
		piskunova: [306, 160]
	};

	function pick(id) {
		selected = id;
		setBranch(id);
	}
</script>

<section class="section" id="contacts">
	<div class="container">
		{#if title}
			<div class="section-head">
				<div use:reveal data-stagger="head">
					<p class="tag">Адреса</p>
					<h2 class="section-title">{branches.length} адресов в Нижнем Новгороде</h2>
					<p class="section-lead">{HOURS}. Выберите удобный филиал — покажем его на карте.</p>
				</div>
			</div>
		{/if}

		<div class="layout">
			<ul class="list" use:reveal data-stagger>
				{#each branches as x, i (x.id)}
					<li class="br" class:on={x.id === selected} style="--i:{i}">
						<button class="sel" aria-pressed={x.id === selected} onclick={() => pick(x.id)}>
							<span class="brand">{x.brand}</span>
							<span class="addr">{x.address}</span>
						</button>
						<span class="row">
							<a href="tel:{x.phone}">{x.phoneLabel}</a>
							<a class="route" href={u(mapLink(x.address))} target="_blank" rel="noopener">
								Маршрут <Icon name="external" size={14} />
							</a>
						</span>
					</li>
				{/each}
			</ul>

			<div class="map" use:reveal>
				<svg viewBox="0 0 600 420" class="scheme" role="img" aria-label="Схема расположения филиалов в Нижнем Новгороде">
					<defs>
						<pattern id="dots" width="16" height="16" patternUnits="userSpaceOnUse">
							<circle cx="2" cy="2" r="1.2" fill="#c9dff0" />
						</pattern>
					</defs>
					<rect width="600" height="420" fill="url(#dots)" />
					<!-- Волга и Ока -->
					<path class="river" d="M-10 92 C 120 70, 220 118, 330 96 S 520 50, 620 70" />
					<path class="river" d="M-10 360 C 70 330, 120 260, 150 200 S 210 120, 262 104" />
					<text x="470" y="52" class="rl">Волга</text>
					<text x="40" y="318" class="rl">Ока</text>
					<!-- условные магистрали -->
					<path class="road" d="M262 120 L 330 190 L 560 270" />
					<path class="road" d="M150 214 L 262 214 L 300 240" />
					<text x="420" y="245" class="road-l" transform="rotate(19 420 245)">Казанское шоссе</text>
					<text x="300" y="132" class="area">Центр</text>
					<text x="110" y="258" class="area">Канавино</text>

					{#each branches as x, i (x.id)}
						{@const [px, py] = pins[x.id]}
						<g
							class="pin"
							class:on={x.id === selected}
							class:dent={x.brand !== 'ИмиджЛаб'}
							transform="translate({px} {py})"
							role="button"
							tabindex="0"
							aria-label={x.address}
							onclick={() => pick(x.id)}
							onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && pick(x.id)}
						>
							<g class="pin-in" style="--i:{i}">
								<circle r="22" class="halo" />
								<circle r="20" cy="-6" class="hit" />
								<path d="M0 -26 C -11 -26 -17 -17 -17 -10 C -17 2 0 14 0 14 C 0 14 17 2 17 -10 C 17 -17 11 -26 0 -26 Z" class="drop" />
								<circle cy="-10" r="5.5" fill="#fff" />
							</g>
						</g>
					{/each}
				</svg>
				<div class="map-card">
					<p class="mc-b">{b.brand}</p>
					<p class="mc-a">{b.address}</p>
					<p class="mc-h"><Icon name="clock" size={15} /> {HOURS}</p>
					<div class="mc-acts">
						<a class="btn btn-primary btn-sm" href={u(mapLink(b.address))} target="_blank" rel="noopener">
							Построить маршрут <Icon name="external" size={15} />
						</a>
						<a class="btn btn-ghost btn-sm" href="tel:{b.phone}">{b.phoneLabel}</a>
					</div>
				</div>
				<p class="legend"><span class="lg lab"></span> ИмиджЛаб <span class="lg dent"></span> ИмиджСтоматология · схема условная</p>
			</div>
		</div>
	</div>
</section>

<style>
	.layout {
		display: grid;
		grid-template-columns: 400px 1fr;
		gap: 20px;
		min-height: 520px;
	}
	.list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 10px;
		align-content: start;
	}
	.sel {
		display: grid;
		gap: 2px;
		width: 100%;
		text-align: left;
		background: none;
		border: 0;
		padding: 0;
	}
	.sel::after {
		content: '';
		position: absolute;
		inset: 0;
		border-radius: 18px;
	}
	.row {
		position: relative;
		z-index: 1;
	}
	.br {
		position: relative;
		width: 100%;
		display: grid;
		gap: 2px;
		text-align: left;
		padding: 16px 18px;
		background: var(--bg);
		border: 1.5px solid transparent;
		border-radius: 18px;
		transition: all 0.2s var(--ease);
	}
	.br:hover {
		background: #fff;
		border-color: var(--line);
	}
	.br.on {
		background: #fff;
		border-color: var(--blue);
		box-shadow: var(--shadow);
	}
	.brand {
		font-size: 12px;
		font-weight: 750;
		color: var(--blue-600);
		text-transform: uppercase;
		letter-spacing: 0.05em;
	}
	.addr {
		font-weight: 750;
		color: var(--ink);
		font-size: 17px;
	}
	.row {
		display: flex;
		justify-content: space-between;
		gap: 10px;
		margin-top: 4px;
		font-size: 15px;
	}
	.row a {
		font-weight: 650;
		text-decoration: none;
	}
	.route {
		display: inline-flex;
		align-items: center;
		gap: 3px;
		color: var(--muted);
	}
	.map {
		position: relative;
		border-radius: var(--r-xl);
		overflow: hidden;
		background: var(--blue-50);
		min-height: 420px;
	}
	.scheme {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
	}
	.river {
		fill: none;
		stroke: #b8dbf3;
		stroke-width: 34;
		stroke-linecap: round;
	}
	.rl {
		font-size: 14px;
		font-weight: 700;
		fill: #6aa7d3;
		font-style: italic;
	}
	.road {
		fill: none;
		stroke: #fff;
		stroke-width: 9;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.road-l,
	.area {
		font-size: 12px;
		font-weight: 650;
		fill: #8aa1b4;
	}
	.area {
		font-size: 13px;
		letter-spacing: 0.08em;
		text-transform: uppercase;
	}
	.pin {
		cursor: pointer;
		outline: none;
	}
	/* метки филиалов опускаются на схему по очереди, когда карта появилась на экране */
	@keyframes pin-drop {
		from {
			opacity: 0;
			transform: translateY(-28px);
		}
	}
	:global(.js-motion) .map:not(:global(.is-in)) .pin-in {
		opacity: 0;
	}
	:global(.js-motion) .map:global(.is-in) .pin-in {
		animation: pin-drop 0.7s var(--ease-out-expo) both;
		animation-delay: calc(250ms + var(--i, 0) * 90ms);
	}
	.pin .drop {
		fill: var(--blue-600);
		stroke: #fff;
		stroke-width: 2;
		transition: transform 0.25s var(--ease), fill 0.2s;
		transform-origin: 0 14px;
	}
	.pin.dent .drop {
		fill: #7a8a99;
	}
	.pin .hit {
		fill: transparent;
	}
	.pin .halo {
		fill: var(--orange);
		opacity: 0;
		transform: translateY(14px) scaleY(0.35);
		transition: opacity 0.25s;
	}
	.pin:hover .drop,
	.pin:focus-visible .drop {
		transform: scale(1.12);
	}
	.pin.on .drop {
		fill: var(--orange);
		transform: scale(1.25);
	}
	.pin.on .halo {
		opacity: 0.25;
	}
	.mc-acts {
		display: flex;
		gap: 8px;
		flex-wrap: wrap;
		margin-top: 12px;
	}
	.legend {
		position: absolute;
		right: 16px;
		bottom: 12px;
		font-size: 12px;
		color: var(--muted);
		display: flex;
		align-items: center;
		gap: 6px;
		background: rgba(255, 255, 255, 0.85);
		padding: 4px 10px;
		border-radius: var(--pill);
	}
	.lg {
		width: 10px;
		height: 10px;
		border-radius: 50%;
		display: inline-block;
		background: var(--blue-600);
	}
	.lg.dent {
		background: #7a8a99;
		margin-left: 6px;
	}
	.map-card {
		position: absolute;
		left: 16px;
		top: 16px;
		background: #fff;
		border-radius: 16px;
		padding: 12px 16px;
		box-shadow: var(--shadow);
		max-width: 320px;
	}
	.mc-b {
		font-size: 12px;
		font-weight: 750;
		color: var(--blue-600);
		text-transform: uppercase;
	}
	.mc-a {
		font-weight: 750;
		color: var(--ink);
	}
	.mc-h {
		display: flex;
		align-items: center;
		gap: 5px;
		font-size: 13px;
		color: var(--muted);
	}
	@media (max-width: 1000px) {
		.layout {
			grid-template-columns: 1fr;
		}
		.list {
			grid-template-columns: 1fr 1fr;
		}
		.map {
			min-height: 340px;
		}
	}
	/* телефон: филиалы — лента карточек, листается вбок, под ней схема с выбранным адресом */
	@media (max-width: 600px) {
		.layout {
			gap: 14px;
		}
		.list {
			display: flex;
			gap: 10px;
			overflow-x: auto;
			overscroll-behavior-x: contain;
			scroll-snap-type: x mandatory;
			scroll-padding-inline: var(--gutter);
			margin-inline: calc(var(--gutter) * -1);
			padding: 2px var(--gutter) 10px;
			scrollbar-width: none;
		}
		.list::-webkit-scrollbar {
			display: none;
		}
		.list .br {
			flex: 0 0 78%;
			scroll-snap-align: start;
			padding: 14px 16px 6px;
		}
		.row a {
			display: inline-flex;
			align-items: center;
			min-height: 44px;
		}
		.map {
			display: flex;
			flex-direction: column;
			min-height: 0;
		}
		.scheme {
			position: relative;
			height: 250px;
		}
		.map-card {
			position: static;
			max-width: none;
			margin: 0 12px 12px;
			box-shadow: none;
		}
		.legend {
			display: none;
		}
	}
</style>
