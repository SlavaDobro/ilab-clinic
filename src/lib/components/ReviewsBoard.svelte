<script>
	import { u } from '#lib/url.js';
	import Icon from '#lib/components/Icon.svelte';
	import { openBooking } from '#lib/state.svelte.js';
	import { formatDate, doctorKey, plural, linkDoctors } from '#lib/reviews.js';

	/**
	 * @typedef {{ name: string, href: string | null, role?: string, photo?: string | null }} Doc
	 * @typedef {{ id: string, name: string, date: string, rating: number, text: string[], doctors: Doc[] }} Review
	 * @type {{ reviews: Review[] }}
	 */
	let { reviews } = $props();

	const STEP = 12;
	const TOP = 12;

	let doctor = $state('');
	let mode = $state('all'); // all | doctors
	let shown = $state(STEP);
	let allDocs = $state(false);
	let docQuery = $state('');
	let open = $state({});
	let listEl = $state();

	// сводка
	const avg = $derived(reviews.reduce((s, r) => s + r.rating, 0) / Math.max(1, reviews.length));
	const dist = $derived([5, 4, 3, 2, 1].map((k) => ({ k, n: reviews.filter((r) => r.rating === k).length })));
	const withDoc = $derived(reviews.filter((r) => r.doctors.length).length);

	// врачи, о которых пишут, — по числу отзывов
	const doctors = $derived.by(() => {
		const map = new Map();
		for (const r of reviews)
			for (const d of r.doctors) {
				const key = doctorKey(d);
				if (!map.has(key)) map.set(key, { ...d, key, n: 0 });
				map.get(key).n++;
			}
		return [...map.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name, 'ru'));
	});
	const current = $derived(doctors.find((d) => d.key === doctor) || null);
	const docList = $derived.by(() => {
		const q = docQuery.trim().toLowerCase();
		if (q) return doctors.filter((d) => (d.name + ' ' + (d.role || '')).toLowerCase().includes(q));
		return allDocs ? doctors : doctors.slice(0, TOP);
	});

	const list = $derived.by(() => {
		if (doctor) return reviews.filter((r) => r.doctors.some((d) => doctorKey(d) === doctor));
		if (mode === 'doctors') return reviews.filter((r) => r.doctors.length);
		return reviews;
	});
	const visible = $derived(list.slice(0, shown));

	// адрес вида /reviews.html?vrach=… — можно поделиться ссылкой на отзывы о враче
	$effect(() => {
		const v = new URLSearchParams(location.search).get('vrach');
		if (v) doctor = v;
	});

	function pick(key) {
		doctor = doctor === key ? '' : key;
		shown = STEP;
		const url = new URL(location.href);
		if (doctor) url.searchParams.set('vrach', doctor);
		else url.searchParams.delete('vrach');
		history.replaceState(history.state, '', url);
		listEl?.scrollIntoView({ behavior: 'smooth', block: 'start' });
	}
	function setMode(m) {
		mode = m;
		doctor = '';
		shown = STEP;
		const url = new URL(location.href);
		url.searchParams.delete('vrach');
		history.replaceState(history.state, '', url);
	}
	const initials = (name) =>
		name
			.replace(/\([^)]*\)/g, '')
			.split(/\s+/)
			.filter(Boolean)
			.slice(0, 2)
			.map((w) => w[0])
			.join('');
</script>

<div class="rb">
	<!-- сводка -->
	<section class="summary" aria-label="Оценки пациентов">
		<div class="score">
			<p class="big">{avg.toFixed(1).replace('.', ',')}</p>
			<p class="stars" aria-label="Средняя оценка {avg.toFixed(2)} из 5">
				{#each Array(5) as _, k (k)}<span class:on={k < Math.round(avg)}>★</span>{/each}
			</p>
			<p class="cnt">{reviews.length} {plural(reviews.length, 'отзыв', 'отзыва', 'отзывов')}</p>
		</div>
		<ul class="dist">
			{#each dist as d (d.k)}
				<li>
					<span class="dk">{d.k} ★</span>
					<span class="bar"><span style="width:{(d.n / Math.max(1, reviews.length)) * 100}%"></span></span>
					<span class="dn">{d.n}</span>
				</li>
			{/each}
		</ul>
		<p class="note">
			<Icon name="user" size={18} />
			<span><b>{withDoc}</b> {plural(withDoc, 'отзыв', 'отзыва', 'отзывов')} — о конкретных врачах. Фамилия врача в тексте ведёт на его страницу.</span>
		</p>
	</section>

	<!-- фильтр по врачу -->
	<section class="docs" aria-labelledby="rb-docs-h">
		<div class="docs-head">
			<h2 id="rb-docs-h">Отзывы о врачах</h2>
			<label class="find">
				<Icon name="search" size={17} />
				<input bind:value={docQuery} type="search" placeholder="Фамилия врача" aria-label="Найти врача в отзывах" />
			</label>
		</div>
		<ul class="doc-chips">
			{#each docList as d (d.key)}
				<li>
					<button class="dc" class:on={doctor === d.key} aria-pressed={doctor === d.key} onclick={() => pick(d.key)}>
						{#if d.photo}
							<img src={d.photo} alt="" width="36" height="36" loading="lazy" />
						{:else}
							<span class="ini">{initials(d.name)}</span>
						{/if}
						<span class="dc-n">{d.name.replace(/\s*\([^)]*\)/, '').split(' ').slice(0, 2).join(' ')}</span>
						<span class="dc-c">{d.n}</span>
					</button>
				</li>
			{/each}
		</ul>
		{#if !docQuery && doctors.length > TOP}
			<button class="more-docs" onclick={() => (allDocs = !allDocs)}>
				{allDocs ? 'Свернуть' : `Ещё ${doctors.length - TOP} ${plural(doctors.length - TOP, 'врач', 'врача', 'врачей')}`}
				<Icon name="down" size={16} class={allDocs ? 'up' : ''} />
			</button>
		{/if}
		{#if docQuery && !docList.length}<p class="empty">Отзывов о таком враче пока нет.</p>{/if}
	</section>

	<!-- выбранный врач -->
	<div class="list-top" bind:this={listEl}>
		{#if current}
			<div class="picked">
				{#if current.photo}<img src={current.photo} alt="" width="64" height="64" />{:else}<span class="ini lg">{initials(current.name)}</span>{/if}
				<div class="p-info">
					<p class="p-k">Отзывы о враче · {current.n}</p>
					<p class="p-n">{current.name}</p>
					{#if current.role}<p class="p-r">{current.role}</p>{/if}
				</div>
				<div class="p-acts">
					{#if current.href}
						<a class="btn btn-ghost btn-sm" href={u(current.href)}>Подробнее о враче</a>
						<button class="btn btn-primary btn-sm" onclick={() => openBooking({ name: current.name, href: current.href })}>Записаться</button>
					{/if}
					<button class="x" onclick={() => pick(current.key)} aria-label="Показать все отзывы"><Icon name="x" size={18} /></button>
				</div>
			</div>
		{:else}
			<div class="seg" role="tablist" aria-label="Какие отзывы показать">
				<button role="tab" aria-selected={mode === 'all'} onclick={() => setMode('all')}>Все <span>{reviews.length}</span></button>
				<button role="tab" aria-selected={mode === 'doctors'} onclick={() => setMode('doctors')}>О врачах <span>{withDoc}</span></button>
			</div>
		{/if}
	</div>

	<!-- отзывы -->
	<ul class="cards">
		{#each visible as r (r.id)}
			{@const long = r.text.join(' ').length > 420}
			<li>
				<article class="card">
					<header>
						<span class="ava" aria-hidden="true">{r.name[0]}</span>
						<div>
							<p class="name">{r.name}</p>
							<p class="date"><time datetime={r.date}>{formatDate(r.date)}</time></p>
						</div>
						<span class="stars sm" aria-label="Оценка {r.rating} из 5">
							{#each Array(5) as _, k (k)}<span class:on={k < r.rating}>★</span>{/each}
						</span>
					</header>
					<blockquote class:clamp={long && !open[r.id]}>
						{#each r.text as p, i (i)}
							<p>
								{#each linkDoctors(p, r.doctors) as s, j (j)}{#if s.d?.href}<a class="mention" href={u(s.d.href)}>{s.t}</a>{:else if s.d}<b class="mention">{s.t}</b>{:else}{s.t}{/if}{/each}
							</p>
						{/each}
					</blockquote>
					{#if long}
						<button class="toggle" onclick={() => (open[r.id] = !open[r.id])}>{open[r.id] ? 'Свернуть' : 'Читать полностью'}</button>
					{/if}
					{#if r.doctors.length}
						<footer>
							{#each r.doctors as d (d.name)}
								{#if d.href}
									<a class="about" href={u(d.href)}>
										{#if d.photo}<img src={d.photo} alt="" width="32" height="32" loading="lazy" />{:else}<span class="ini">{initials(d.name)}</span>{/if}
										<span><small>Отзыв о враче</small>{d.name.replace(/\s*\([^)]*\)/, '')}</span>
										<Icon name="arrow" size={16} />
									</a>
								{:else}
									<span class="about">
										{#if d.photo}<img src={d.photo} alt="" width="32" height="32" loading="lazy" />{:else}<span class="ini">{initials(d.name)}</span>{/if}
										<span><small>Отзыв о враче</small>{d.name}</span>
									</span>
								{/if}
							{/each}
						</footer>
					{/if}
				</article>
			</li>
		{/each}
	</ul>

	{#if list.length > shown}
		<div class="more">
			<button class="btn btn-ghost" onclick={() => (shown += STEP)}>
				Показать ещё · осталось {list.length - shown}
			</button>
		</div>
	{/if}
</div>

<style>
	.rb {
		display: grid;
		gap: 28px;
		container: rb / inline-size;
	}
	/* сводка */
	.summary {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		gap: 18px 32px;
		align-items: center;
		padding: 26px 28px;
		border-radius: var(--r-xl);
		background: linear-gradient(135deg, #fff8ef 0%, #fff 55%, var(--blue-50) 100%);
		border: 1px solid var(--line);
	}
	.score {
		text-align: center;
		padding-right: 32px;
		border-right: 1px solid var(--line);
	}
	.big {
		font-size: 64px;
		font-weight: 800;
		line-height: 1;
		letter-spacing: -0.04em;
		color: var(--ink);
	}
	.stars {
		color: #d6dde4;
		font-size: 22px;
		letter-spacing: 2px;
		white-space: nowrap;
	}
	.stars .on {
		color: #f5a623;
	}
	.stars.sm {
		font-size: 15px;
		letter-spacing: 1px;
		margin-left: auto;
	}
	.cnt {
		font-size: 14px;
		color: var(--muted);
		font-weight: 650;
	}
	.dist {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 6px;
	}
	.dist li {
		display: grid;
		grid-template-columns: 38px minmax(0, 1fr) 36px;
		align-items: center;
		gap: 10px;
		font-size: 14px;
		color: var(--muted);
		font-variant-numeric: tabular-nums;
	}
	.bar {
		height: 8px;
		border-radius: 8px;
		background: #e9eef3;
		overflow: hidden;
	}
	.bar span {
		display: block;
		height: 100%;
		border-radius: inherit;
		background: linear-gradient(90deg, #f5a623, #f07c32);
	}
	.dn {
		text-align: right;
		font-weight: 700;
		color: var(--ink);
	}
	.note {
		grid-column: 1 / -1;
		display: flex;
		align-items: flex-start;
		gap: 10px;
		font-size: 15px;
		color: var(--text);
		background: #fff;
		border-radius: 14px;
		padding: 10px 14px;
	}
	.note :global(svg) {
		flex: none;
		margin-top: 2px;
		color: var(--blue);
	}

	/* врачи */
	.docs-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 16px;
		flex-wrap: wrap;
		margin-bottom: 14px;
	}
	.docs h2 {
		font-size: 24px;
	}
	.find {
		display: flex;
		align-items: center;
		gap: 8px;
		background: var(--bg);
		border-radius: var(--pill);
		padding: 0 16px;
		color: var(--muted);
		width: min(280px, 100%);
	}
	.find:focus-within {
		background: #fff;
		box-shadow: 0 0 0 3px color-mix(in srgb, var(--blue) 25%, transparent);
	}
	.find input {
		flex: 1;
		min-width: 0;
		border: 0;
		outline: 0;
		background: transparent;
		font: inherit;
		height: 42px;
		color: var(--ink);
	}
	.doc-chips {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	.dc {
		display: inline-flex;
		align-items: center;
		gap: 9px;
		padding: 4px 6px 4px 4px;
		border-radius: var(--pill);
		border: 1.5px solid var(--line);
		background: #fff;
		color: var(--ink);
		font: inherit;
		font-size: 14px;
		font-weight: 650;
		transition: all 0.18s var(--ease);
	}
	.dc:hover {
		border-color: var(--blue);
	}
	.dc.on {
		background: var(--ink);
		border-color: var(--ink);
		color: #fff;
	}
	.dc img,
	.ini {
		width: 34px;
		height: 34px;
		border-radius: 50%;
		object-fit: cover;
		object-position: center 20%;
		flex: none;
	}
	.ini {
		display: inline-grid;
		place-items: center;
		background: var(--blue-50);
		color: var(--blue-700);
		font-size: 12px;
		font-weight: 800;
	}
	.dc-c {
		min-width: 26px;
		height: 26px;
		padding: 0 7px;
		border-radius: var(--pill);
		background: var(--orange-50);
		color: var(--orange-600);
		font-size: 13px;
		font-weight: 800;
		display: inline-grid;
		place-items: center;
	}
	.dc.on .dc-c {
		background: var(--orange);
		color: #fff;
	}
	.more-docs {
		margin-top: 12px;
		display: inline-flex;
		align-items: center;
		gap: 6px;
		background: none;
		border: 0;
		padding: 0;
		font: inherit;
		font-weight: 700;
		color: var(--blue-600);
	}
	.more-docs :global(.up) {
		transform: rotate(180deg);
	}
	.empty {
		color: var(--muted);
		margin-top: 10px;
	}

	/* выбранный врач / переключатель */
	.list-top {
		scroll-margin-top: calc(var(--header-h) + 16px);
	}
	.seg {
		display: inline-flex;
		padding: 4px;
		border-radius: var(--pill);
		background: var(--bg);
	}
	.seg button {
		border: 0;
		background: none;
		font: inherit;
		font-weight: 700;
		font-size: 15px;
		color: var(--muted);
		padding: 9px 18px;
		border-radius: var(--pill);
	}
	.seg button span {
		font-weight: 600;
		opacity: 0.7;
		margin-left: 4px;
	}
	.seg button[aria-selected='true'] {
		background: #fff;
		color: var(--ink);
		box-shadow: var(--shadow-sm);
	}
	.picked {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr) auto;
		align-items: center;
		gap: 16px;
		padding: 14px 16px;
		border-radius: var(--r-lg);
		background: var(--ink);
		color: #fff;
	}
	.picked img,
	.ini.lg {
		width: 64px;
		height: 64px;
		border-radius: 18px;
		object-fit: cover;
		object-position: center 20%;
	}
	.ini.lg {
		font-size: 20px;
	}
	.p-k {
		font-size: 12px;
		font-weight: 750;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: #ffb98a;
	}
	.p-n {
		font-size: 19px;
		font-weight: 800;
	}
	.p-r {
		font-size: 14px;
		color: #b9c7d3;
	}
	.p-acts {
		display: flex;
		align-items: center;
		gap: 8px;
	}
	.p-acts .btn-ghost {
		color: #fff;
		border-color: rgba(255, 255, 255, 0.3);
		background: transparent;
	}
	.x {
		width: 38px;
		height: 38px;
		border-radius: 50%;
		border: 0;
		background: rgba(255, 255, 255, 0.1);
		color: #fff;
		display: grid;
		place-items: center;
	}

	/* карточки */
	.cards {
		list-style: none;
		margin: 0;
		padding: 0;
		columns: 2 320px;
		column-gap: 16px;
	}
	.cards li {
		break-inside: avoid;
		margin-bottom: 16px;
	}
	.card {
		background: #fff;
		border: 1px solid var(--line);
		border-radius: var(--r-lg);
		padding: 22px;
		display: flex;
		flex-direction: column;
	}
	header {
		display: flex;
		align-items: center;
		gap: 12px;
		margin-bottom: 12px;
	}
	.ava {
		width: 42px;
		height: 42px;
		border-radius: 50%;
		background: var(--blue-50);
		color: var(--blue-700);
		font-weight: 800;
		display: grid;
		place-items: center;
		flex: none;
	}
	.name {
		font-weight: 750;
		color: var(--ink);
	}
	.date {
		font-size: 13px;
		color: var(--muted);
	}
	blockquote {
		margin: 0;
		font-size: 16px;
		line-height: 1.6;
		color: var(--text);
	}
	blockquote p + p {
		margin-top: 8px;
	}
	.clamp {
		display: -webkit-box;
		-webkit-line-clamp: 7;
		line-clamp: 7;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
	.mention {
		font-weight: 700;
		color: var(--blue-700);
	}
	a.mention {
		text-decoration: underline;
		text-decoration-color: color-mix(in srgb, var(--blue) 40%, transparent);
		text-underline-offset: 3px;
	}
	a.mention:hover {
		text-decoration-color: currentColor;
	}
	.toggle {
		align-self: flex-start;
		margin-top: 8px;
		background: none;
		border: 0;
		padding: 0;
		font: inherit;
		font-weight: 700;
		color: var(--blue-600);
	}
	footer {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		margin-top: 16px;
		padding-top: 14px;
		border-top: 1px dashed var(--line);
	}
	.about {
		display: inline-flex;
		align-items: center;
		gap: 10px;
		padding: 5px 12px 5px 5px;
		border-radius: var(--pill);
		background: var(--bg);
		color: var(--ink);
		text-decoration: none;
		font-size: 14px;
		font-weight: 700;
		line-height: 1.2;
		max-width: 100%;
	}
	.about img,
	.about .ini {
		width: 32px;
		height: 32px;
	}
	.about small {
		display: block;
		font-size: 11px;
		font-weight: 650;
		color: var(--muted);
	}
	a.about:hover {
		background: var(--blue-50);
		color: var(--blue-700);
	}
	a.about :global(svg) {
		color: var(--blue);
		flex: none;
	}
	.more {
		text-align: center;
	}

	@container rb (max-width: 720px) {
		.picked {
			grid-template-columns: auto minmax(0, 1fr);
		}
		.p-acts {
			grid-column: 1 / -1;
		}
		.p-acts .x {
			margin-left: auto;
		}
	}
	@container rb (max-width: 520px) {
		.summary {
			grid-template-columns: 1fr;
			padding: 20px;
		}
		.score {
			padding: 0 0 14px;
			border-right: 0;
			border-bottom: 1px solid var(--line);
		}
		.cards {
			columns: 1;
		}
		.card {
			padding: 18px;
		}
	}
</style>
