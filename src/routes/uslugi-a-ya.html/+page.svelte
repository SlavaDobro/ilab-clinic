<script>
	import { u } from '#lib/url.js';
	import Seo from '#lib/components/Seo.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import { currentBranch, openBooking } from '#lib/state.svelte.js';
	import { plural } from '#lib/reviews.js';

	let { data } = $props();
	const branch = $derived(currentBranch());

	const ALPHABET = 'АБВГДЕЖЗИЙКЛМНОПРСТУФХЦЧШЩЭЮЯ'.split('');

	let query = $state('');
	let dept = $state('');
	let activeLetter = $state('');

	const deptBy = $derived(new Map(data.depts.map((d) => [d.href, d])));
	const norm = (s) => s.toLowerCase().replace(/ё/g, 'е');

	const filtered = $derived.by(() => {
		const words = norm(query).trim().split(/\s+/).filter(Boolean);
		return data.items.filter((it) => {
			if (dept && it.dept !== dept) return false;
			if (!words.length) return true;
			const hay = norm(it.title + ' ' + deptBy.get(it.dept).title + ' ' + it.q);
			// каждое слово запроса — по началу (3+ буквы), чтобы «колен» нашёл «коленного»
			return words.every((w) => hay.includes(w.length > 4 ? w.slice(0, w.length - 1) : w));
		});
	});
	const groups = $derived.by(() => {
		const map = new Map();
		for (const it of filtered) {
			if (!map.has(it.letter)) map.set(it.letter, []);
			map.get(it.letter).push(it);
		}
		const order = [...ALPHABET, '#'];
		return [...map.entries()].sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0]));
	});
	const present = $derived(new Set(groups.map((g) => g[0])));

	// подсветка совпадения в названии
	function parts(title) {
		const q = norm(query).trim().split(/\s+/)[0];
		if (!q || q.length < 2) return [{ t: title }];
		const i = norm(title).indexOf(q.length > 4 ? q.slice(0, q.length - 1) : q);
		if (i < 0) return [{ t: title }];
		const len = q.length > 4 ? q.length - 1 : q.length;
		return [{ t: title.slice(0, i) }, { t: title.slice(i, i + len), m: true }, { t: title.slice(i + len) }];
	}

	function go(letter) {
		const el = document.getElementById('az-' + letter);
		if (!el) return;
		activeLetter = letter;
		el.scrollIntoView({ behavior: 'smooth', block: 'start' });
	}

	// буква, до которой докрутили
	$effect(() => {
		groups;
		const io = new IntersectionObserver(
			(entries) => {
				for (const e of entries) if (e.isIntersecting) activeLetter = e.target.dataset.letter;
			},
			{ rootMargin: '-30% 0px -65% 0px' }
		);
		for (const el of document.querySelectorAll('.az-group')) io.observe(el);
		return () => io.disconnect();
	});
</script>

<Seo title={data.seo.title} head={data.seo.head} />

<div class="page-head">
	<div class="container">
		<nav class="crumbs" aria-label="Навигационная цепочка">
			<a href={u('/')}>Главная</a>
			<Icon name="right" size={14} />
			<span aria-current="page">Услуги и заболевания</span>
		</nav>
		<div class="ph">
			<div>
				<p class="tag">Указатель</p>
				<h1>Услуги и заболевания от&nbsp;А&nbsp;до&nbsp;Я</h1>
				<p class="lead">
					{data.items.length} {plural(data.items.length, 'страница', 'страницы', 'страниц')} о диагностике, лечении и приёме специалистов
					в {data.depts.length} {data.depts.length % 10 === 1 && data.depts.length % 100 !== 11 ? 'отделении' : 'отделениях'}. Начните вводить
					название — или опишите, что беспокоит.
				</p>
			</div>
			<label class="big-search">
				<Icon name="search" size={22} />
				<input bind:value={query} type="search" placeholder="Например, «колено», «варикоз», «УЗИ»" aria-label="Поиск по услугам и заболеваниям" />
				{#if query}<button class="clr" onclick={() => (query = '')} aria-label="Очистить"><Icon name="x" size={18} /></button>{/if}
			</label>
		</div>
	</div>
</div>

<!-- буквы и отделения -->
<div class="bar">
	<div class="container bar-in">
		<nav class="letters" aria-label="Буквы">
			{#each ALPHABET as l (l)}
				<button class:on={activeLetter === l} disabled={!present.has(l)} onclick={() => go(l)}>{l}</button>
			{/each}
			{#if present.has('#')}<button class:on={activeLetter === '#'} onclick={() => go('#')}>A–Z</button>{/if}
		</nav>
	</div>
</div>

<div class="container body">
	<aside class="depts" aria-label="Отделения">
		<p class="side-h">Отделения</p>
		<ul>
			<li>
				<button class:on={!dept} onclick={() => (dept = '')}>
					<span class="dot all"></span> Все <span class="n">{data.items.length}</span>
				</button>
			</li>
			{#each data.depts as d (d.href)}
				<li>
					<button class:on={dept === d.href} onclick={() => (dept = dept === d.href ? '' : d.href)} style="--c:{d.color}">
						<span class="dot"></span>
						<span class="dt">{d.title}</span>
						<span class="n">{d.n}</span>
					</button>
				</li>
			{/each}
		</ul>
	</aside>

	<div class="results">
		{#if query || dept}
			<p class="found">
				Найдено: <b>{filtered.length}</b>
				{#if dept}<span class="chip" style="--c:{deptBy.get(dept).color}">{deptBy.get(dept).title} <button onclick={() => (dept = '')} aria-label="Сбросить отделение"><Icon name="x" size={14} /></button></span>{/if}
			</p>
		{/if}

		{#each groups as [letter, list] (letter)}
			<section class="az-group" id="az-{letter}" data-letter={letter}>
				<h2 class="L">{letter === '#' ? 'A–Z' : letter}</h2>
				<ul>
					{#each list as it (it.href)}
						{@const d = deptBy.get(it.dept)}
						<li>
							<a href={u(it.href)} style="--c:{d.color}">
								<span class="t">{#each parts(it.title) as p, i (i)}{#if p.m}<mark>{p.t}</mark>{:else}{p.t}{/if}{/each}</span>
								<span class="d"><span class="dot"></span>{d.title}</span>
							</a>
						</li>
					{/each}
				</ul>
			</section>
		{/each}

		{#if !filtered.length}
			<div class="none">
				<p class="none-t">Ничего не нашлось</p>
				<p>Попробуйте другое слово или позвоните — администратор подскажет, к какому врачу записаться.</p>
				<div class="none-acts">
					<a class="btn btn-ghost" href="tel:{branch.phone}"><Icon name="phone" size={18} /> {branch.phoneLabel}</a>
					<button class="btn btn-primary" onclick={() => openBooking()}>Записаться онлайн</button>
				</div>
			</div>
		{/if}
	</div>
</div>

<style>
	.page-head {
		background: radial-gradient(80% 140% at 100% 0%, #e2f0fb 0%, #f4f8fc 50%, #fff 100%);
		padding: 28px 0 34px;
	}
	.crumbs {
		display: flex;
		align-items: center;
		gap: 6px;
		font-size: 14px;
		color: var(--muted);
		margin-bottom: 16px;
	}
	.crumbs a {
		color: var(--muted);
		text-decoration: none;
	}
	.crumbs span {
		color: var(--text);
		font-weight: 600;
	}
	.ph {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 520px);
		gap: 40px;
		align-items: end;
	}
	h1 {
		font-size: clamp(32px, 4vw, 52px);
		font-weight: 800;
		letter-spacing: -0.03em;
		line-height: 1.05;
		margin: 8px 0 12px;
	}
	.lead {
		color: var(--muted);
		font-size: 18px;
		max-width: 620px;
	}
	.big-search {
		display: flex;
		align-items: center;
		gap: 12px;
		background: #fff;
		border-radius: 20px;
		padding: 0 14px 0 20px;
		box-shadow: var(--shadow-lg);
		color: var(--blue-600);
	}
	.big-search:focus-within {
		box-shadow: var(--shadow-lg), 0 0 0 3px color-mix(in srgb, var(--blue) 30%, transparent);
	}
	.big-search input {
		flex: 1;
		min-width: 0;
		height: 64px;
		border: 0;
		outline: 0;
		background: transparent;
		font: inherit;
		font-size: 18px;
		color: var(--ink);
	}
	.big-search input::-webkit-search-cancel-button {
		display: none;
	}
	.clr {
		width: 36px;
		height: 36px;
		border-radius: 50%;
		border: 0;
		background: var(--bg);
		color: var(--muted);
		display: grid;
		place-items: center;
	}

	/* буквы */
	.bar {
		position: sticky;
		top: var(--header-h);
		z-index: 5;
		background: rgba(255, 255, 255, 0.92);
		backdrop-filter: blur(10px);
		border-bottom: 1px solid var(--line);
	}
	.letters {
		display: flex;
		gap: 2px;
		overflow-x: auto;
		scrollbar-width: none;
		padding: 8px 0;
	}
	.letters button {
		flex: none;
		min-width: 34px;
		height: 34px;
		padding: 0 6px;
		border: 0;
		border-radius: 10px;
		background: none;
		font: inherit;
		font-weight: 750;
		font-size: 15px;
		color: var(--ink);
		transition: background 0.15s, color 0.15s;
	}
	.letters button:hover:not(:disabled) {
		background: var(--blue-50);
		color: var(--blue-700);
	}
	.letters button.on {
		background: var(--ink);
		color: #fff;
	}
	.letters button:disabled {
		color: #c3ccd5;
		cursor: default;
	}

	/* тело */
	.body {
		display: grid;
		grid-template-columns: 270px minmax(0, 1fr);
		gap: 44px;
		align-items: start;
		padding-top: 28px;
		padding-bottom: 60px;
	}
	.depts {
		position: sticky;
		top: calc(var(--header-h) + 72px);
		max-height: calc(100vh - var(--header-h) - 90px);
		overflow: auto;
		scrollbar-width: thin;
	}
	.side-h {
		font-size: 13px;
		font-weight: 750;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--muted);
		margin: 0 0 8px 12px;
	}
	.depts ul {
		list-style: none;
		margin: 0;
		padding: 0;
	}
	.depts button {
		width: 100%;
		display: grid;
		grid-template-columns: auto minmax(0, 1fr) auto;
		align-items: center;
		gap: 10px;
		text-align: left;
		padding: 8px 12px;
		border: 0;
		border-radius: 10px;
		background: none;
		font: inherit;
		font-size: 15px;
		font-weight: 550;
		color: #4a5563;
		line-height: 1.3;
	}
	.depts button:hover {
		background: var(--bg);
		color: var(--ink);
	}
	.depts button.on {
		background: color-mix(in srgb, var(--c, var(--ink)) 10%, #fff);
		color: var(--ink);
		font-weight: 700;
	}
	.dot {
		width: 9px;
		height: 9px;
		border-radius: 50%;
		background: var(--c, var(--blue));
		flex: none;
	}
	.dot.all {
		background: conic-gradient(#2f8fd0 0 25%, #13998f 0 50%, #e9762b 0 75%, #5464d1 0);
	}
	.n {
		font-size: 13px;
		color: var(--muted);
		font-variant-numeric: tabular-nums;
	}

	.found {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 10px;
		color: var(--muted);
		margin-bottom: 18px;
	}
	.found b {
		color: var(--ink);
	}
	.chip {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 4px 6px 4px 12px;
		border-radius: var(--pill);
		background: color-mix(in srgb, var(--c) 12%, #fff);
		color: var(--ink);
		font-weight: 650;
		font-size: 14px;
	}
	.chip button {
		width: 24px;
		height: 24px;
		border-radius: 50%;
		border: 0;
		background: #fff;
		display: grid;
		place-items: center;
		color: var(--muted);
	}

	.az-group {
		display: grid;
		grid-template-columns: 64px minmax(0, 1fr);
		gap: 20px;
		padding: 22px 0;
		border-top: 1px solid var(--line);
		scroll-margin-top: calc(var(--header-h) + 64px);
	}
	.az-group:first-of-type {
		border-top: 0;
		padding-top: 0;
	}
	.L {
		font-size: 44px;
		font-weight: 800;
		line-height: 1;
		color: var(--blue-100);
		-webkit-text-stroke: 1.5px var(--blue-600);
		position: sticky;
		top: calc(var(--header-h) + 72px);
		align-self: start;
	}
	.az-group ul {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
		gap: 8px;
	}
	.az-group a {
		height: 100%;
		display: flex;
		flex-direction: column;
		gap: 4px;
		padding: 12px 14px 12px 16px;
		border-radius: 14px;
		background: var(--bg);
		border-left: 3px solid var(--c);
		text-decoration: none;
		transition: all 0.18s var(--ease);
	}
	.az-group a:hover {
		background: #fff;
		box-shadow: var(--shadow);
		transform: translateY(-1px);
	}
	.t {
		font-weight: 700;
		color: var(--ink);
		line-height: 1.3;
	}
	a:hover .t {
		color: var(--blue-700);
	}
	mark {
		background: #ffe2c9;
		color: inherit;
		border-radius: 4px;
		padding: 0 1px;
	}
	.d {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		font-size: 13px;
		color: var(--muted);
	}
	.d .dot {
		width: 7px;
		height: 7px;
	}
	.none {
		padding: 32px;
		border-radius: var(--r-xl);
		background: var(--bg);
		text-align: center;
	}
	.none-t {
		font-size: 22px;
		font-weight: 800;
		color: var(--ink);
		margin-bottom: 6px;
	}
	.none p {
		color: var(--muted);
	}
	.none-acts {
		display: flex;
		justify-content: center;
		flex-wrap: wrap;
		gap: 10px;
		margin-top: 18px;
	}

	@media (max-width: 1000px) {
		.ph {
			grid-template-columns: 1fr;
			gap: 20px;
		}
		.body {
			grid-template-columns: minmax(0, 1fr);
			gap: 16px;
			padding-top: 16px;
		}
		.depts {
			position: static;
			max-height: none;
			overflow: visible;
		}
		.side-h {
			display: none;
		}
		.depts ul {
			display: flex;
			gap: 6px;
			overflow-x: auto;
			scrollbar-width: none;
			margin-inline: calc(var(--gutter) * -1);
			padding: 2px var(--gutter);
		}
		.depts li {
			flex: none;
		}
		.depts button {
			display: inline-flex;
			border: 1px solid var(--line);
			border-radius: var(--pill);
			padding: 7px 12px;
			font-size: 14px;
			white-space: nowrap;
		}
	}
	@media (max-width: 600px) {
		.page-head {
			padding: 18px 0 22px;
		}
		.lead {
			font-size: 16px;
		}
		.big-search input {
			height: 54px;
			font-size: 16px;
		}
		.az-group {
			grid-template-columns: minmax(0, 1fr);
			gap: 10px;
		}
		.L {
			position: static;
			font-size: 34px;
		}
		.az-group ul {
			grid-template-columns: minmax(0, 1fr);
		}
	}
</style>
