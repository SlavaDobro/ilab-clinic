<script>
	// Каталог врачей для страниц «Специалисты …»: поиск, фильтры, алфавит, плитка/список.
	import { u } from '#lib/url.js';
	import Icon from './Icon.svelte';
	import DoctorCard from './DoctorCard.svelte';
	import { branches, directionGroups } from '#lib/data/site.js';
	import { openBooking } from '#lib/state.svelte.js';

	/** @type {{ h1: string, path: string, doctors: any[], allDoctors: any[], tabs: {title: string, href: string}[], crumbs: any[] }} */
	let { h1, path, doctors, allDoctors, tabs, crumbs } = $props();

	// ---------- справочники ----------
	const CLINIC_KEYS = [
		['kazanskoe', /Казанск/i],
		['novaya', /Нов[ао]/i],
		['varvarskaya', /Варварск/i],
		['piskunova', /Пискунов/i],
		['dolgopolova', /Долгополов/i]
	];
	const clinicsOf = (addr = '') => CLINIC_KEYS.filter(([, re]) => re.test(addr)).map(([id]) => id);
	const shortAddr = (id) => branches.find((b) => b.id === id)?.address.replace(/\s*\(.*\)/, '') || id;

	const GROUP_OF = [
		[/стомат/i, 'dental'], [/женск|мужск|поликлин/i, 'adult'], [/детск/i, 'kids'],
		[/пласт|эстет|космет/i, 'beauty'], [/диагност/i, 'diag'], [/операц|хирург/i, 'surgery']
	];
	const tabColor = (t) => directionGroups.find((g) => g.id === (GROUP_OF.find(([re]) => re.test(t))?.[1] || 'diag'))?.color;

	const flagsOf = (role = '') => {
		const r = role.toLowerCase();
		return {
			kmn: /к\.м\.н|д\.м\.н|кандидат мед|доктор мед/.test(r),
			high: /высшей категории|высшая категория/.test(r),
			head: /главный врач|зав\.|заведующ|руководит/.test(r),
			kids: /детск|педиатр/.test(r)
		};
	};

	// специальности из строки «врач стоматолог-ортодонт, к.м.н.»
	function specsOf(role = '') {
		return role
			.toLowerCase()
			.replace(/к\.м\.н\.?|д\.м\.н\.?|высшей категории|высшая категория|главный врач|зав\.[^,]*|заведующ[^,]*/g, '')
			.split(/[,;]| и /)
			.map((s) => s.replace(/^\s*врач[\s-]*/, '').replace(/[–—]/g, '-').replace(/\s*-\s*/g, '-').replace(/[.\s]+$/g, '').trim())
			.filter((s) => s.length > 3 && s.length < 40);
	}

	const plural = (n, a, b, c) => {
		const m10 = n % 10, m100 = n % 100;
		return m10 === 1 && m100 !== 11 ? a : m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20) ? b : c;
	};

	// ---------- состояние ----------
	let q = $state('');
	let scope = $state('dept'); // dept | all
	let clinic = $state('');
	let spec = $state('');
	let letter = $state('');
	let fl = $state({ kmn: false, high: false, head: false, kids: false });
	let view = $state('grid');
	let sort = $state('az');
	let filtersOpen = $state(false);

	const base = $derived(scope === 'all' ? allDoctors : doctors);
	const enriched = $derived(
		base.map((d) => ({ ...d, _c: clinicsOf(d.address), _f: flagsOf(d.role), _s: specsOf(d.role), _l: (d.name || '').trim()[0]?.toUpperCase() }))
	);

	const topSpecs = $derived.by(() => {
		const cnt = new Map();
		for (const d of enriched) for (const s of d._s) cnt.set(s, (cnt.get(s) || 0) + 1);
		return [...cnt.entries()].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([s]) => s);
	});
	const clinicsHere = $derived(CLINIC_KEYS.map(([id]) => id).filter((id) => enriched.some((d) => d._c.includes(id))));
	const letters = $derived([...new Set(enriched.map((d) => d._l).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ru')));

	const shown = $derived.by(() => {
		const query = q.trim().toLowerCase();
		let list = enriched.filter((d) => {
			if (query && !(d.name + ' ' + d.role + ' ' + d.address + ' ' + (d.groupTitle || '')).toLowerCase().includes(query)) return false;
			if (clinic && !d._c.includes(clinic)) return false;
			if (spec && !d._s.includes(spec)) return false;
			if (letter && d._l !== letter) return false;
			for (const k of Object.keys(fl)) if (fl[k] && !d._f[k]) return false;
			return true;
		});
		if (sort === 'az') list = [...list].sort((a, b) => a.name.localeCompare(b.name, 'ru'));
		return list;
	});

	const activeCount = $derived((clinic ? 1 : 0) + (spec ? 1 : 0) + (letter ? 1 : 0) + Object.values(fl).filter(Boolean).length);
	function reset() {
		clinic = spec = letter = '';
		fl = { kmn: false, high: false, head: false, kids: false };
		q = '';
	}

	const stats = $derived({
		total: doctors.length,
		kmn: doctors.filter((d) => flagsOf(d.role).kmn).length,
		head: doctors.filter((d) => flagsOf(d.role).head).length
	});
	const wall = $derived(doctors.filter((d) => d.photo).slice(0, 10));
</script>

<!-- ======= шапка каталога ======= -->
<section class="hero">
	<div class="container hero-in">
		<div class="hero-text">
			<nav class="crumbs" aria-label="Навигационная цепочка">
				<a href={u('/')}>Главная</a>
				{#each crumbs as c (c.href)}<Icon name="right" size={14} /><a href={u(c.href)}>{c.title}</a>{/each}
				<Icon name="right" size={14} /><span aria-current="page">{h1}</span>
			</nav>
			<h1>{h1}</h1>
			<dl class="stats">
				<div><dt>{stats.total}</dt><dd>{plural(stats.total, 'врач', 'врача', 'врачей')}</dd></div>
				{#if stats.kmn}<div><dt>{stats.kmn}</dt><dd>{plural(stats.kmn, 'кандидат', 'кандидата', 'кандидатов')} наук</dd></div>{/if}
				{#if stats.head}<div><dt>{stats.head}</dt><dd>{plural(stats.head, 'руководитель', 'руководителя', 'руководителей')}</dd></div>{/if}
			</dl>

			<div class="search">
				<label class="field">
					<Icon name="search" size={20} />
					<input bind:value={q} type="search" placeholder="Фамилия, специальность или адрес" aria-label="Найти врача" />
				</label>
				<div class="scope" role="radiogroup" aria-label="Где искать">
					<button role="radio" aria-checked={scope === 'dept'} onclick={() => (scope = 'dept')}>В этом отделении</button>
					<button role="radio" aria-checked={scope === 'all'} onclick={() => (scope = 'all')}>Во всех · {allDoctors.length}</button>
				</div>
			</div>
		</div>

		<div class="wall" aria-hidden="true">
			{#each wall as d, i (d.href + i)}
				<img src={d.photo} alt="" loading="lazy" style="--i:{i}" />
			{/each}
			<div class="wall-badge">
				<span class="wb-n">{allDoctors.length}</span>
				<span class="wb-t">специалистов<br />в «ИмиджЛаб»</span>
			</div>
		</div>
	</div>
</section>

<!-- ======= отделения ======= -->
<div class="container">
	<nav class="depts" aria-label="Отделения">
		{#each tabs as t (t.href)}
			<a href={u(t.href)} aria-current={t.href === path ? 'page' : undefined} style="--c:{tabColor(t.title)}">
				<span class="dot"></span>{t.title}
			</a>
		{/each}
	</nav>
</div>

<!-- ======= фильтры и результаты ======= -->
<div class="container body">
	<button class="filters-toggle" aria-expanded={filtersOpen} onclick={() => (filtersOpen = !filtersOpen)}>
		<Icon name="filter" size={18} /> Фильтры {#if activeCount}<span class="cnt">{activeCount}</span>{/if}
		<Icon name="down" size={18} />
	</button>

	<aside class="filters" class:open={filtersOpen} aria-label="Фильтры">
		{#if clinicsHere.length > 1}
			<div class="fgroup">
				<p class="fh">Клиника</p>
				<div class="fchips">
					<button class:on={!clinic} onclick={() => (clinic = '')}>Все</button>
					{#each clinicsHere as id (id)}
						<button class:on={clinic === id} onclick={() => (clinic = clinic === id ? '' : id)}>
							<Icon name="pin" size={14} /> {shortAddr(id)}
						</button>
					{/each}
				</div>
			</div>
		{/if}

		<div class="fgroup">
			<p class="fh">Квалификация</p>
			<div class="toggles">
				<label><input type="checkbox" bind:checked={fl.kmn} /> <span>Кандидат или доктор наук</span></label>
				<label><input type="checkbox" bind:checked={fl.high} /> <span>Высшая категория</span></label>
				<label><input type="checkbox" bind:checked={fl.head} /> <span>Руководители</span></label>
				<label><input type="checkbox" bind:checked={fl.kids} /> <span>Детские специалисты</span></label>
			</div>
		</div>

		{#if topSpecs.length}
			<div class="fgroup">
				<p class="fh">Специальность</p>
				<div class="fchips">
					{#each topSpecs as s (s)}
						<button class:on={spec === s} onclick={() => (spec = spec === s ? '' : s)}>{s}</button>
					{/each}
				</div>
			</div>
		{/if}

		<div class="fgroup">
			<p class="fh">По фамилии</p>
			<div class="abc">
				{#each letters as l (l)}
					<button class:on={letter === l} onclick={() => (letter = letter === l ? '' : l)}>{l}</button>
				{/each}
			</div>
		</div>

		{#if activeCount || q}
			<button class="reset" onclick={reset}><Icon name="x" size={16} /> Сбросить всё</button>
		{/if}
	</aside>

	<section class="results" aria-live="polite">
		<div class="rhead">
			<p class="found">
				{#if scope === 'all'}Во всех отделениях: {/if}<b>{shown.length}</b> {plural(shown.length, 'врач', 'врача', 'врачей')}
			</p>
			<div class="rtools">
				<button class="tool" aria-pressed={sort === 'az'} onclick={() => (sort = sort === 'az' ? 'default' : 'az')}>А–Я</button>
				<div class="viewsw" role="radiogroup" aria-label="Вид">
					<button role="radio" aria-checked={view === 'grid'} aria-label="Плиткой" onclick={() => (view = 'grid')}><Icon name="grid" size={18} /></button>
					<button role="radio" aria-checked={view === 'list'} aria-label="Списком" onclick={() => (view = 'list')}><Icon name="list" size={18} /></button>
				</div>
			</div>
		</div>

		{#if view === 'grid'}
			<ul class="grid">
				{#each shown as d (d.href || d.name)}<li><DoctorCard doctor={d} /></li>{/each}
			</ul>
		{:else}
			<ul class="list">
				{#each shown as d (d.href || d.name)}
					<li class="row">
						<a class="r-photo" href={u(d.href || '#')} tabindex="-1" aria-hidden="true">
							{#if d.photo}<img src={d.photo} alt="" loading="lazy" />{:else}<span>{d.name[0]}</span>{/if}
						</a>
						<div class="r-info">
							<a class="r-name" href={u(d.href || '#')}>{d.name}</a>
							<p class="r-role">{d.role}</p>
							{#if d.address}<p class="r-addr"><Icon name="pin" size={14} /> {d.address}</p>{/if}
						</div>
						<div class="r-acts">
							{#if d.href}<a class="btn btn-ghost btn-sm" href={u(d.href)}>Подробнее о враче</a>{/if}
							<button class="btn btn-primary btn-sm" onclick={() => openBooking({ name: d.name, href: d.href })}>Записаться</button>
						</div>
					</li>
				{/each}
			</ul>
		{/if}

		{#if !shown.length}
			<div class="empty">
				<p class="e-t">Никого не нашли</p>
				<p>Попробуйте другую фамилию, уберите фильтры или ищите во всех отделениях.</p>
				<div class="e-a">
					{#if scope === 'dept'}<button class="btn btn-blue btn-sm" onclick={() => (scope = 'all')}>Искать во всех отделениях</button>{/if}
					<button class="btn btn-ghost btn-sm" onclick={reset}>Сбросить фильтры</button>
				</div>
			</div>
		{/if}
	</section>
</div>

<style>
	/* ---------- шапка ---------- */
	.hero {
		position: relative;
		overflow: clip;
		background: radial-gradient(80% 140% at 85% 10%, #dcecf9 0%, #eef5fb 40%, #fff 85%);
		padding: 30px 0 40px;
	}
	.hero-in {
		display: grid;
		grid-template-columns: minmax(0, 1.25fr) minmax(320px, 1fr);
		gap: 48px;
		align-items: center;
	}
	.crumbs {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 6px;
		font-size: 14px;
		color: var(--muted);
		margin-bottom: 14px;
	}
	.crumbs a {
		color: var(--muted);
		text-decoration: none;
	}
	.crumbs span {
		color: var(--text);
		font-weight: 600;
	}
	h1 {
		font-size: clamp(30px, 3.6vw, 48px);
		font-weight: 800;
		letter-spacing: -0.03em;
	}
	.stats {
		display: flex;
		gap: 28px;
		margin: 18px 0 26px;
		flex-wrap: wrap;
	}
	.stats div {
		display: grid;
	}
	dt {
		font-size: 32px;
		font-weight: 800;
		color: var(--blue-700);
		letter-spacing: -0.03em;
		line-height: 1;
	}
	dd {
		margin: 4px 0 0;
		color: var(--muted);
		font-size: 14px;
	}
	.search {
		display: grid;
		gap: 10px;
		max-width: 620px;
	}
	.field {
		display: flex;
		align-items: center;
		gap: 10px;
		background: #fff;
		border: 1.5px solid var(--line);
		border-radius: var(--pill);
		padding: 0 20px;
		color: var(--muted);
		box-shadow: var(--shadow);
	}
	.field:focus-within {
		border-color: var(--blue);
		box-shadow: 0 0 0 4px color-mix(in srgb, var(--blue) 15%, transparent), var(--shadow);
	}
	.field input {
		flex: 1;
		border: 0;
		outline: 0;
		background: transparent;
		font: inherit;
		font-size: 17px;
		height: 56px;
		color: var(--ink);
		min-width: 0;
	}
	.scope {
		display: inline-flex;
		justify-self: start;
		gap: 4px;
		padding: 4px;
		border-radius: var(--pill);
		background: rgba(255, 255, 255, 0.7);
		border: 1px solid var(--line);
	}
	.scope button {
		border: 0;
		background: none;
		border-radius: var(--pill);
		padding: 7px 14px;
		font-size: 14px;
		font-weight: 650;
		color: var(--muted);
	}
	.scope button[aria-checked='true'] {
		background: var(--ink);
		color: #fff;
	}

	/* мозаика лиц */
	.wall {
		position: relative;
		display: grid;
		grid-template-columns: repeat(4, 1fr);
		gap: 10px;
		transform: rotate(-4deg);
	}
	.wall img {
		width: 100%;
		aspect-ratio: 1;
		object-fit: cover;
		object-position: center 20%;
		border-radius: 22px;
		box-shadow: var(--shadow);
		animation: float 6s ease-in-out infinite;
		animation-delay: calc(var(--i) * -0.55s);
	}
	.wall img:nth-child(3n + 2) {
		transform: translateY(14px);
	}
	@keyframes float {
		50% {
			translate: 0 -6px;
		}
	}
	.wall-badge {
		grid-column: 3 / span 2;
		grid-row: 2;
		align-self: center;
		background: var(--orange);
		color: #fff;
		border-radius: 22px;
		padding: 16px 18px;
		box-shadow: 0 16px 30px -12px rgba(240, 124, 50, 0.7);
		display: flex;
		align-items: center;
		gap: 12px;
		transform: rotate(4deg);
		z-index: 1;
	}
	.wb-n {
		font-size: 40px;
		font-weight: 800;
		letter-spacing: -0.03em;
		line-height: 1;
	}
	.wb-t {
		font-size: 14px;
		font-weight: 650;
		line-height: 1.25;
	}

	/* ---------- отделения ---------- */
	.depts {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		margin: 6px 0 24px;
	}
	.depts a {
		--c: var(--blue);
		display: inline-flex;
		align-items: center;
		gap: 8px;
		padding: 9px 16px;
		border-radius: var(--pill);
		border: 1.5px solid var(--line);
		background: #fff;
		color: var(--text);
		font-weight: 650;
		font-size: 15px;
		text-decoration: none;
		transition: all 0.2s var(--ease);
	}
	.depts a:hover {
		border-color: var(--c);
	}
	.dot {
		width: 9px;
		height: 9px;
		border-radius: 50%;
		background: var(--c);
	}
	.depts a[aria-current='page'] {
		background: var(--c);
		border-color: var(--c);
		color: #fff;
	}
	.depts a[aria-current='page'] .dot {
		background: #fff;
	}

	/* ---------- фильтры + результаты ---------- */
	.body {
		display: grid;
		grid-template-columns: 270px minmax(0, 1fr);
		gap: 32px;
		align-items: start;
		padding-bottom: 40px;
	}
	.filters-toggle {
		display: none;
	}
	.filters {
		position: sticky;
		top: calc(var(--header-h) + 16px);
		display: grid;
		gap: 22px;
		padding: 22px;
		border-radius: var(--r-xl);
		background: var(--bg);
		max-height: calc(100vh - var(--header-h) - 32px);
		overflow: auto;
		scrollbar-width: thin;
	}
	.fh {
		font-size: 12px;
		font-weight: 800;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--muted);
		margin-bottom: 10px;
	}
	.fchips {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	.fchips button {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		border: 1px solid var(--line);
		background: #fff;
		border-radius: var(--pill);
		padding: 6px 11px;
		font-size: 13px;
		font-weight: 600;
		color: var(--text);
		text-align: left;
	}
	.fchips button:first-letter {
		text-transform: uppercase;
	}
	.fchips button.on {
		background: var(--blue-600);
		border-color: var(--blue-600);
		color: #fff;
	}
	.toggles {
		display: grid;
		gap: 8px;
	}
	.toggles label {
		display: flex;
		align-items: center;
		gap: 10px;
		font-size: 15px;
		cursor: pointer;
	}
	.toggles input {
		appearance: none;
		width: 38px;
		height: 22px;
		border-radius: 11px;
		background: #cfd8e1;
		position: relative;
		flex: none;
		cursor: pointer;
		transition: background 0.2s;
	}
	.toggles input::after {
		content: '';
		position: absolute;
		top: 3px;
		left: 3px;
		width: 16px;
		height: 16px;
		border-radius: 50%;
		background: #fff;
		box-shadow: 0 1px 2px rgba(0, 0, 0, 0.2);
		transition: transform 0.2s var(--ease);
	}
	.toggles input:checked {
		background: var(--orange);
	}
	.toggles input:checked::after {
		transform: translateX(16px);
	}
	.abc {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(32px, 1fr));
		gap: 4px;
	}
	.abc button {
		height: 32px;
		border: 0;
		border-radius: 9px;
		background: #fff;
		font-weight: 750;
		font-size: 14px;
		color: var(--ink);
	}
	.abc button:hover {
		background: var(--blue-50);
	}
	.abc button.on {
		background: var(--ink);
		color: #fff;
	}
	.reset {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		justify-self: start;
		border: 0;
		background: none;
		padding: 0;
		font-weight: 700;
		color: var(--orange-600);
	}

	.rhead {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		margin-bottom: 16px;
		flex-wrap: wrap;
	}
	.found {
		color: var(--muted);
	}
	.found b {
		color: var(--ink);
		font-size: 20px;
	}
	.rtools {
		display: flex;
		gap: 8px;
		align-items: center;
	}
	.tool {
		border: 1.5px solid var(--line);
		background: #fff;
		border-radius: var(--pill);
		padding: 6px 14px;
		font-weight: 700;
		font-size: 14px;
	}
	.tool[aria-pressed='true'] {
		border-color: var(--ink);
		background: var(--ink);
		color: #fff;
	}
	.viewsw {
		display: inline-flex;
		background: var(--bg);
		border-radius: var(--pill);
		padding: 3px;
	}
	.viewsw button {
		width: 38px;
		height: 32px;
		border: 0;
		border-radius: var(--pill);
		background: none;
		color: var(--muted);
		display: grid;
		place-items: center;
	}
	.viewsw button[aria-checked='true'] {
		background: #fff;
		color: var(--ink);
		box-shadow: var(--shadow-sm);
	}

	.grid {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
		gap: 16px;
	}
	.grid > li {
		min-width: 0;
	}
	.list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 10px;
	}
	.row {
		display: grid;
		grid-template-columns: 76px minmax(0, 1fr) auto;
		gap: 18px;
		align-items: center;
		padding: 10px 16px 10px 10px;
		border: 1px solid var(--line);
		border-radius: 20px;
		background: #fff;
		transition: box-shadow 0.2s;
	}
	.row:hover {
		box-shadow: var(--shadow);
	}
	.r-photo {
		width: 76px;
		height: 76px;
		border-radius: 16px;
		overflow: hidden;
		background: var(--blue-50);
		display: grid;
		place-items: center;
		font-weight: 800;
		color: var(--blue-600);
		text-decoration: none;
	}
	.r-photo img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		object-position: center 20%;
	}
	.r-name {
		font-weight: 750;
		color: var(--ink);
		text-decoration: none;
		font-size: 17px;
	}
	.r-name:hover {
		color: var(--blue-700);
	}
	.r-role {
		font-size: 14px;
		color: var(--muted);
	}
	.r-role:first-letter {
		text-transform: uppercase;
	}
	.r-addr {
		display: flex;
		align-items: center;
		gap: 4px;
		font-size: 13px;
		color: var(--muted);
		margin-top: 2px;
	}
	.r-acts {
		display: flex;
		gap: 8px;
	}
	.empty {
		text-align: center;
		padding: 48px 20px;
		background: var(--bg);
		border-radius: var(--r-xl);
		color: var(--muted);
	}
	.e-t {
		font-size: 20px;
		font-weight: 800;
		color: var(--ink);
		margin-bottom: 4px;
	}
	.e-a {
		display: flex;
		gap: 10px;
		justify-content: center;
		flex-wrap: wrap;
		margin-top: 16px;
	}

	@media (max-width: 1000px) {
		.hero-in {
			grid-template-columns: 1fr;
		}
		.wall {
			display: none;
		}
	}
	@media (max-width: 900px) {
		.body {
			grid-template-columns: minmax(0, 1fr);
			gap: 12px;
		}
		.filters-toggle {
			display: flex;
			align-items: center;
			gap: 8px;
			justify-self: start;
			border: 1.5px solid var(--line);
			background: #fff;
			border-radius: var(--pill);
			padding: 9px 16px;
			font-weight: 700;
		}
		.cnt {
			background: var(--orange);
			color: #fff;
			border-radius: var(--pill);
			padding: 0 8px;
			font-size: 13px;
		}
		.filters {
			display: none;
			position: static;
			max-height: none;
		}
		.filters.open {
			display: grid;
		}
		.depts {
			flex-wrap: nowrap;
			overflow-x: auto;
			margin-inline: calc(var(--gutter) * -1);
			padding-inline: var(--gutter);
			scrollbar-width: none;
		}
		.depts a {
			flex: none;
		}
		.grid {
			grid-template-columns: repeat(2, minmax(0, 1fr));
			gap: 10px;
		}
		.row {
			grid-template-columns: 64px minmax(0, 1fr);
		}
		.r-photo {
			width: 64px;
			height: 64px;
		}
		.r-acts {
			grid-column: 1 / -1;
		}
		.r-acts > * {
			flex: 1;
		}
		.stats {
			gap: 20px;
			margin: 14px 0 20px;
		}
		dt {
			font-size: 26px;
		}
	}
</style>
