<script>
	import { u } from '#lib/url.js';
	import Icon from '#lib/components/Icon.svelte';
	import SearchBox from '#lib/components/SearchBox.svelte';
	import { popularQueries, symptoms, branches, directions, AZ_HREF } from '#lib/data/site.js';
	import { currentBranch, openBooking } from '#lib/state.svelte.js';
	import { countUp, parallax } from '#lib/motion.js';

	/** @type {{ doctorsCount: number }} */
	let { doctorsCount } = $props();
	const branch = $derived(currentBranch());

	const stats = $derived([
		{ n: `${Math.floor(directions.length / 5) * 5}+`, t: 'направлений' },
		{ n: String(doctorsCount), t: 'врачей' },
		{ n: String(branches.length), t: 'адресов в городе' },
		{ n: '8–20', t: 'без выходных' }
	]);
</script>

<section class="hero">
	<div class="bg" aria-hidden="true">
		<div class="grid-lines" use:parallax={{ speed: 0.25 }}></div>
		<div class="blob b1" use:parallax={{ speed: 0.12 }}></div>
	</div>

	<div class="container hero-in">
		<div class="left">
			<p class="tag">Медицинский центр «ИмиджЛаб»</p>
			<!-- слова поднимаются из-под маски по очереди; текст для поиска и экранных чтецов не меняется -->
			<h1>
				<span class="w" style="--w:0"><span>Многопрофильный</span></span> <span class="w" style="--w:1"><span>медицинский</span></span> <span class="w" style="--w:2"><span>центр</span></span>
				<span class="city"><span class="w" style="--w:3"><span>в&nbsp;Нижнем</span></span> <span class="w" style="--w:4"><span>Новгороде</span></span></span>
			</h1>
			<p class="lead">
				Диагностика, лечение и хирургия для взрослых и детей. Найдите врача или услугу —
				и запишитесь онлайн за пару минут.
			</p>

			<div class="search"><SearchBox size="lg" /></div>

			<div class="popular">
				<span>Часто ищут:</span>
				{#each popularQueries as p (p.label)}
					<a href={u(p.href)}>{p.label}</a>
				{/each}
			</div>

			<dl class="stats">
				{#each stats as s, i (s.t)}
					<div style="--i:{i}">
						<!-- счётчик анимируется в скрытой от чтецов копии; чтец сразу слышит итоговое число -->
						<dt><span class="sr-only">{s.n}</span><span aria-hidden="true" use:countUp={{ delay: 800, early: true }}>{s.n}</span></dt>
						<dd>{s.t}</dd>
					</div>
				{/each}
			</dl>
		</div>

		<aside class="helper" aria-labelledby="helper-t">
			<div class="helper-head">
				<span class="pulse" aria-hidden="true"></span>
				<p id="helper-t">Что вас беспокоит?</p>
			</div>
			<p class="helper-s">Подскажем, к какому специалисту обратиться</p>
			<ul>
				{#each symptoms.slice(0, 6) as s, i (s.label)}
					<li class:extra={i >= 4} style="--i:{i}">
						<a href={u(s.href)}>
							<span class="st">{s.label}</span>
							<span class="sh">{s.hint}</span>
							<span class="go"><Icon name="arrow" size={18} /></span>
						</a>
					</li>
				{/each}
			</ul>
			<a class="az-link" href={u(AZ_HREF)}>
				<span>Все услуги и заболевания от А до Я</span>
				<Icon name="arrow" size={16} />
			</a>
			<div class="helper-foot">
				<span>Не нашли свой случай?</span>
				<a href="tel:{branch.phone}"><Icon name="phone" size={16} /> {branch.phoneLabel}</a>
			</div>
			<button class="btn btn-primary helper-btn" onclick={openBooking}>
				Записаться онлайн <Icon name="arrow" size={18} />
			</button>
		</aside>
	</div>
</section>

<style>
	.hero {
		position: relative;
		overflow: clip;
		padding: 56px 0 120px;
		background: linear-gradient(180deg, #f1f7fc 0%, #f7fafd 60%, #fff 100%);
	}
	.bg {
		position: absolute;
		inset: 0;
		pointer-events: none;
	}
	.grid-lines {
		position: absolute;
		inset: 0;
		background-image:
			linear-gradient(to right, rgba(47, 143, 208, 0.07) 1px, transparent 1px),
			linear-gradient(to bottom, rgba(47, 143, 208, 0.07) 1px, transparent 1px);
		background-size: 48px 48px;
		mask-image: radial-gradient(ellipse 80% 70% at 30% 30%, #000 30%, transparent 80%);
	}
	/* один мягкий холодный свет за карточкой — без тёплых пятен, строже */
	.blob {
		position: absolute;
		border-radius: 50%;
	}
	.b1 {
		width: 760px;
		height: 760px;
		right: -220px;
		top: -280px;
		background: radial-gradient(circle, rgba(47, 143, 208, 0.2), rgba(47, 143, 208, 0.06) 45%, transparent 70%);
	}
	.hero-in {
		position: relative;
		display: grid;
		grid-template-columns: minmax(0, 1.35fr) minmax(340px, 1fr);
		gap: 56px;
		align-items: center;
	}
	h1 {
		/* второе ограничение — чтобы «Многопрофильный» (~9 кеглей шириной) влезал в 320 px */
		font-size: max(28px, min(clamp(36px, 4.9vw, 66px), calc((100vw - 2 * var(--gutter)) / 9.4)));
		font-weight: 800;
		letter-spacing: -0.04em;
		line-height: 1.02;
	}
	.city {
		display: block;
		color: var(--blue-600);
	}
	/* маска слова: запас снизу под выносные элементы «р», «у», «ф» */
	.w {
		display: inline-block;
		overflow: clip;
		vertical-align: top;
		padding-bottom: 0.1em;
		margin-bottom: -0.1em;
	}
	.w > span {
		display: inline-block;
	}

	/* ===== Первый экран: одна связная сцена при загрузке =====
	   метка → слова заголовка → текст → поиск → цифры; карточка подбора выезжает параллельно */
	@keyframes word {
		from {
			translate: 0 108%;
		}
	}
	@keyframes rise {
		from {
			opacity: 0;
			translate: 0 18px;
		}
	}
	@keyframes card {
		from {
			opacity: 0;
			translate: 0 28px;
			scale: 0.985;
		}
	}
	:global(.js-motion) .w > span {
		animation: word 0.9s var(--ease-out-expo) both;
		animation-delay: calc(120ms + var(--w) * 70ms);
	}
	:global(.js-motion) .left > .tag,
	:global(.js-motion) .lead,
	:global(.js-motion) .search,
	:global(.js-motion) .popular,
	:global(.js-motion) .stats > div {
		animation: rise 0.8s var(--ease-out-expo) both;
	}
	:global(.js-motion) .left > .tag {
		animation-delay: 0ms;
	}
	:global(.js-motion) .lead {
		animation-delay: 480ms;
	}
	:global(.js-motion) .search {
		animation-delay: 570ms;
	}
	:global(.js-motion) .popular {
		animation-delay: 660ms;
	}
	:global(.js-motion) .stats > div {
		animation-delay: calc(740ms + var(--i, 0) * 70ms);
	}
	:global(.js-motion) .helper {
		animation: card 1s var(--ease-out-expo) 260ms both;
	}
	:global(.js-motion) .helper li {
		animation: rise 0.7s var(--ease-out-expo) both;
		animation-delay: calc(520ms + var(--i, 0) * 60ms);
	}
	dt {
		font-variant-numeric: tabular-nums;
	}
	.lead {
		font-size: 19px;
		color: var(--muted);
		margin: 20px 0 30px;
		max-width: 560px;
	}
	.search {
		max-width: 620px;
	}
	.popular {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
		margin-top: 16px;
		font-size: 15px;
		color: var(--muted);
	}
	.popular a {
		background: #fff;
		border: 1px solid var(--line);
		border-radius: var(--pill);
		padding: 5px 13px;
		font-weight: 650;
		text-decoration: none;
		color: var(--text);
		transition: all 0.2s;
	}
	.popular a:hover {
		border-color: var(--blue);
		color: var(--blue-700);
	}
	.stats {
		display: flex;
		gap: 36px;
		margin: 40px 0 0;
		flex-wrap: wrap;
	}
	.stats div {
		display: grid;
	}
	dt {
		font-size: 30px;
		font-weight: 800;
		color: var(--ink);
		letter-spacing: -0.03em;
		line-height: 1.1;
	}
	dd {
		margin: 0;
		color: var(--muted);
		font-size: 15px;
	}

	/* helper card */
	.helper {
		background: rgba(255, 255, 255, 0.86);
		backdrop-filter: blur(10px);
		border: 1px solid rgba(220, 237, 249, 0.9);
		border-radius: var(--r-xl);
		padding: 28px;
		box-shadow: var(--shadow-lg);
	}
	.helper-head {
		display: flex;
		align-items: center;
		gap: 10px;
	}
	.helper-head p {
		font-size: 22px;
		font-weight: 800;
		color: var(--ink);
		letter-spacing: -0.02em;
	}
	.pulse {
		width: 10px;
		height: 10px;
		border-radius: 50%;
		background: var(--orange);
		box-shadow: 0 0 0 0 rgba(240, 124, 50, 0.6);
		animation: pulse 2s infinite;
	}
	@keyframes pulse {
		70% {
			box-shadow: 0 0 0 10px rgba(240, 124, 50, 0);
		}
		100% {
			box-shadow: 0 0 0 0 rgba(240, 124, 50, 0);
		}
	}
	.helper-s {
		color: var(--muted);
		font-size: 15px;
		margin: 2px 0 16px 20px;
	}
	.helper ul {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 6px;
	}
	.helper a {
		text-decoration: none;
	}
	.helper li a {
		display: grid;
		grid-template-columns: 1fr auto;
		align-items: center;
		padding: 11px 14px;
		border-radius: 14px;
		background: var(--bg);
		transition: background 0.2s, transform 0.2s var(--ease);
	}
	.helper li a:hover {
		background: var(--blue-50);
		transform: translateX(3px);
	}
	.st {
		font-weight: 700;
		color: var(--ink);
		font-size: 16px;
	}
	.sh {
		grid-column: 1;
		font-size: 13px;
		color: var(--muted);
	}
	.go {
		grid-row: 1 / span 2;
		grid-column: 2;
		color: var(--blue-600);
		width: 32px;
		height: 32px;
		border-radius: 50%;
		background: #fff;
		display: grid;
		place-items: center;
	}
	.az-link {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
		margin-top: 10px;
		padding: 11px 14px;
		border-radius: 14px;
		border: 1.5px dashed var(--blue-100);
		color: var(--blue-700);
		font-weight: 750;
		font-size: 15px;
		text-decoration: none;
		transition: all 0.2s var(--ease);
	}
	.az-link:hover {
		border-style: solid;
		border-color: var(--blue);
		background: var(--blue-50);
	}
	.helper-foot {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 10px;
		font-size: 14px;
		color: var(--muted);
		margin: 16px 2px 14px;
		flex-wrap: wrap;
	}
	.helper-foot a {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		font-weight: 800;
		color: var(--ink);
	}
	.helper-btn {
		width: 100%;
	}

	@media (max-width: 1000px) {
		.hero-in {
			grid-template-columns: 1fr;
			gap: 36px;
		}
	}
	@media (max-width: 640px) {
		.hero {
			padding: 28px 0 90px;
		}
		.lead {
			font-size: 17px;
			margin: 14px 0 22px;
		}
		.stats {
			display: grid;
			grid-template-columns: 1fr 1fr;
			gap: 16px 20px;
			margin-top: 28px;
		}
		.extra,
		.helper-btn {
			display: none;
		}
		dt {
			font-size: 24px;
		}
		.helper {
			padding: 20px;
			border-radius: 24px;
		}
		.tag {
			font-size: 13px;
		}
	}
</style>
