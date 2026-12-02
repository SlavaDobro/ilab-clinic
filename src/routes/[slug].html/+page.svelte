<script>
	import { u } from '#lib/url.js';
	import Seo from '#lib/components/Seo.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import DoctorCard from '#lib/components/DoctorCard.svelte';
	import Reviews from '#lib/home/Reviews.svelte';
	import Branches from '#lib/home/Branches.svelte';
	import BookingWidget from '#lib/components/BookingWidget.svelte';
	import DoctorsDirectory from '#lib/components/DoctorsDirectory.svelte';
	import ReviewsBoard from '#lib/components/ReviewsBoard.svelte';
	import { plural } from '#lib/reviews.js';
	import { currentBranch, openBooking } from '#lib/state.svelte.js';
	import { HOURS } from '#lib/data/site.js';

	let { data } = $props();
	const branch = $derived(currentBranch());
	const current = $derived(data.sidebar.find((s) => s.href === data.path || s.children.some((c) => c.href === data.path)));
	const minutes = $derived(Math.max(1, Math.round((data.html.replace(/<[^>]+>/g, '').length || 0) / 1100)));
	const isDoctor = $derived(data.type === 'doctor');
	let sideOpen = $state(false);
	let activeToc = $state('');
	let progress = $state(0);
	let query = $state('');
	let priceQuery = $state('');
	let priceEmpty = $state(false);
	let proseEl = $state();
	let allSvc = $state(false);
	const svcShown = $derived(allSvc ? data.services : data.services.slice(0, 8));

	const badges = $derived.by(() => {
		const r = (data.profile?.role || '').toLowerCase();
		const b = [];
		if (r.includes('к.м.н') || r.includes('кандидат мед')) b.push('Кандидат медицинских наук');
		if (r.includes('д.м.н')) b.push('Доктор медицинских наук');
		if (r.includes('высшей категории') || r.includes('высшая категория')) b.push('Высшая категория');
		if (r.includes('главный врач') || r.includes('зав.') || r.includes('заведующ')) b.push('Руководитель');
		return b;
	});

	const shownDoctors = $derived.by(() => {
		const q = query.trim().toLowerCase();
		if (!q) return data.doctors;
		return data.doctors.filter((d) => (d.name + ' ' + d.role + ' ' + d.address).toLowerCase().includes(q));
	});

	// подсветка раздела в оглавлении
	$effect(() => {
		data.path;
		if (!data.toc.length) return;
		const io = new IntersectionObserver(
			(entries) => {
				for (const e of entries) if (e.isIntersecting) activeToc = e.target.id;
			},
			{ rootMargin: '-20% 0px -70% 0px' }
		);
		for (const t of data.toc) {
			const el = document.getElementById(t.id);
			if (el) io.observe(el);
		}
		return () => io.disconnect();
	});

	// полоса прогресса чтения
	$effect(() => {
		data.path;
		if (!data.long) return;
		const on = () => {
			const el = proseEl;
			if (!el) return;
			const r = el.getBoundingClientRect();
			const total = r.height - innerHeight * 0.6;
			progress = Math.min(1, Math.max(0, -r.top / Math.max(1, total)));
		};
		on();
		addEventListener('scroll', on, { passive: true });
		return () => removeEventListener('scroll', on);
	});

	// поиск по прайсу: скрываем строки таблиц, которые не подходят
	$effect(() => {
		const q = priceQuery.trim().toLowerCase();
		if (!proseEl || data.type !== 'prices') return;
		let shown = 0;
		for (const tr of proseEl.querySelectorAll('tr')) {
			const t = tr.textContent.toLowerCase();
			const head = tr.querySelector('td > strong:only-child') && !/\d/.test(tr.cells[tr.cells.length - 1]?.textContent || '');
			const ok = !q || t.includes(q);
			tr.style.display = ok || (head && !q) ? '' : 'none';
			if (ok && !head) shown++;
		}
		priceEmpty = !!q && shown === 0;
	});
</script>

<Seo title={data.seo.title} head={data.seo.head} />

{#if data.long}
	<div class="progress" style="transform: scaleX({progress})" aria-hidden="true"></div>
{/if}

{#snippet crumbsNav()}
	<nav class="crumbs" aria-label="Навигационная цепочка">
		<a href={u('/')}>Главная</a>
		{#each data.crumbs as c (c.href + c.title)}
			<Icon name="right" size={14} />
			<a href={u(c.href)}>{c.title}</a>
		{/each}
		<Icon name="right" size={14} />
		<span aria-current="page">{data.h1}</span>
	</nav>
{/snippet}

{#if data.type === 'doctors-list'}
	<DoctorsDirectory h1={data.h1} path={data.path} doctors={data.doctors} allDoctors={data.allDoctors} tabs={data.tabs} crumbs={data.crumbs} />
{:else}
<!-- ======= шапка страницы ======= -->
{#if isDoctor}
	<section class="doc-hero">
		<div class="container dh-in">
			<div class="dh-photo">
				{#if data.profile.photo}
					<img src={data.profile.photo} alt={data.h1} width="420" height="520" />
				{:else}
					<span class="ini">{data.h1.split(' ').slice(0, 2).map((w) => w[0]).join('')}</span>
				{/if}
			</div>
			<div class="dh-info">
				{@render crumbsNav()}
				<p class="tag">{data.profile.group || 'Специалист ИмиджЛаб'}</p>
				<h1>{data.h1}</h1>
				{#if data.profile.role}<p class="dh-role">{data.profile.role}</p>{/if}
				{#if badges.length}
					<ul class="dh-badges">
						{#each badges as b (b)}<li><Icon name="award" size={16} /> {b}</li>{/each}
					</ul>
				{/if}
				{#if data.profile.address}
					<p class="dh-addr"><Icon name="pin" size={18} /> {data.profile.address}</p>
				{/if}
				<div class="dh-actions">
					<a class="btn btn-primary" href="#zapis">Записаться к врачу</a>
					<a class="btn btn-ghost" href="tel:{branch.phone}"><Icon name="phone" size={18} /> {branch.phoneLabel}</a>
				</div>
			</div>
		</div>
	</section>
{:else}
	<div class="page-head">
		<div class="container">
			{@render crumbsNav()}
			<div class="ph-row">
				{#if data.dept}
					<span class="ph-ic"><Icon name={data.dept.icon} size={30} stroke={1.6} /></span>
				{/if}
				<div>
					<h1>{data.h1}</h1>
					<p class="ph-meta">
						{#if data.dept && !data.dept.isParent}<a href={u(data.dept.href)}>{data.dept.title}</a>{/if}
						{#if data.html && (data.type === 'page' || data.type === 'post') && minutes > 1}
							<span><Icon name="clock" size={14} /> {minutes} мин чтения</span>
						{/if}
						{#if data.type === 'doctors-list'}<span>{data.doctors.length} специалистов</span>{/if}
					</p>
				</div>
			</div>
		</div>
	</div>
{/if}

<!-- ======= тело ======= -->
<div class="container layout" class:no-side={!data.sidebar.length || isDoctor || data.type === 'doctors-list'}>
	{#if data.sidebar.length && !isDoctor && data.type !== 'doctors-list'}
		<aside class="side">
			<button class="side-toggle" aria-expanded={sideOpen} onclick={() => (sideOpen = !sideOpen)}>
				<span>{current?.title ?? 'Отделения'}</span>
				<Icon name="down" size={18} />
			</button>
			<nav class="side-nav" class:open={sideOpen} aria-label="Разделы">
				<p class="side-h">Отделения</p>
				<ul>
					{#each data.sidebar as s (s.href)}
						{@const isCur = s === current}
						<li class:cur={isCur}>
							<a href={u(s.href)} aria-current={s.href === data.path ? 'page' : undefined}>{s.title}</a>
							{#if isCur && s.children.length}
								<ul class="sub">
									{#each s.children as c (c.href)}
										<li><a href={u(c.href)} aria-current={c.href === data.path ? 'page' : undefined}>{c.title}</a></li>
									{/each}
								</ul>
							{/if}
						</li>
					{/each}
				</ul>
			</nav>
		</aside>
	{/if}

	<article class="content">
		<!-- запись к врачу: встроенный виджет Инфоклиники с выбранным врачом -->
		{#if isDoctor}
			<section class="block book-inline" id="zapis">
				<h2 class="block-h">Записаться онлайн</h2>
				<p class="bi-s">Врач уже выбран — укажите клинику и удобное время.</p>
				<BookingWidget doctorHref={data.path} doctorName={data.h1} inline />
			</section>
		{/if}

		<!-- услуги отделения -->
		{#if data.dept?.isParent && data.services.length}
			<section class="block">
				<h2 class="block-h">Услуги отделения</h2>
				<ul class="svc">
					{#each svcShown as s (s.href)}
						<li><a href={u(s.href)}><span>{s.title}</span><Icon name="arrow" size={18} /></a></li>
					{/each}
				</ul>
				{#if data.services.length > 8}
					<button class="btn btn-ghost btn-sm more-svc" onclick={() => (allSvc = !allSvc)}>
						{allSvc ? 'Свернуть' : 'Все услуги отделения (' + data.services.length + ')'}
					</button>
				{/if}
			</section>
		{/if}

		<!-- списки врачей -->
		{#if data.type === 'doctors-list'}
			<div class="dl-tools">
				<nav class="pills dl-tabs" aria-label="Отделения">
					{#each data.tabs as t (t.href)}
						<a class="pill" href={u(t.href)} aria-current={t.href === data.path ? 'page' : undefined}>{t.title}</a>
					{/each}
				</nav>
				<label class="filter">
					<Icon name="search" size={18} />
					<input bind:value={query} type="search" placeholder="Фамилия или специальность" aria-label="Найти врача" />
				</label>
			</div>
			<ul class="doc-grid">
				{#each shownDoctors as d (d.name + d.address)}
					<li><DoctorCard doctor={d} /></li>
				{/each}
			</ul>
			{#if !shownDoctors.length}<p class="empty">Никого не нашли. Попробуйте другую фамилию или специальность.</p>{/if}
		{/if}

		<!-- разделы-хабы -->
		{#if data.cards.length}
			<ul class="hub">
				{#each data.cards as c (c.href)}
					<li>
						<a href={u(c.href)}>
							<span class="hub-ic"><Icon name={c.icon} size={22} /></span>
							<span class="hub-t">{c.title}</span>
							<Icon name="arrow" size={18} />
						</a>
					</li>
				{/each}
			</ul>
		{/if}

		<!-- новости -->
		{#if data.posts.length}
			<ul class="news">
				{#each data.posts as p (p.href)}
					<li>
						<a href={u(p.href)}>
							{#if p.img}<img src={p.img} alt="" loading="lazy" width="150" height="150" />{:else}<span class="news-ph"><Icon name="file" size={28} /></span>{/if}
							<span class="news-t">{p.title}</span>
							{#if p.excerpt}<span class="news-x">{p.excerpt}</span>{/if}
							<span class="link-arrow">Читать <Icon name="arrow" size={16} /></span>
						</a>
					</li>
				{/each}
			</ul>
		{/if}

		<!-- поиск по прайсу -->
		{#if data.type === 'prices'}
			<label class="filter price-filter">
				<Icon name="search" size={18} />
				<input bind:value={priceQuery} type="search" placeholder="Найти услугу в прайсе" aria-label="Поиск по прайсу" />
			</label>
			{#if priceEmpty}<p class="empty">По запросу «{priceQuery}» ничего не нашлось.</p>{/if}
		{/if}

		{#if data.html.trim() && data.type !== 'doctors-list'}
			<div class="prose" bind:this={proseEl}>{@html data.html}</div>
		{/if}
		{#if data.reviews}
			<ReviewsBoard reviews={data.reviews} />
		{/if}

			<!-- отзывы о враче -->
			{#if data.doctorReviews?.count}
				<section class="block">
					<div class="block-head">
						<h2 class="block-h">Отзывы пациентов <span class="cnt">{data.doctorReviews.count}</span></h2>
						{#if data.doctorReviews.count > data.doctorReviews.items.length}
							<a class="link-arrow" href={u('/reviews.html') + '?vrach=' + encodeURIComponent(data.doctorReviews.key)}>
								Все {data.doctorReviews.count} {plural(data.doctorReviews.count, 'отзыв', 'отзыва', 'отзывов')} <Icon name="arrow" size={16} />
							</a>
						{:else}
							<a class="link-arrow" href={u('/reviews.html')}>Все отзывы о клинике <Icon name="arrow" size={16} /></a>
						{/if}
					</div>
					<Reviews reviews={data.doctorReviews.items} compact self={data.path} />
				</section>
			{/if}
		{#if data.slug === 'kontakty'}
			<div class="embed"><Branches title={false} /></div>
		{/if}

		<!-- врачи отделения -->
		{#if data.deptDoctors.length}
			<section class="block">
				<div class="block-head">
					<h2 class="block-h">Врачи отделения</h2>
					<a class="link-arrow" href={u('/specialisty-poliklinicheskogo-otdeleniya.html')}>Все врачи <Icon name="arrow" size={16} /></a>
				</div>
				<ul class="doc-grid">
					{#each data.deptDoctors as d (d.href)}<li><DoctorCard doctor={d} /></li>{/each}
				</ul>
			</section>
		{/if}

		<!-- соседние услуги на странице подраздела -->
		{#if data.dept && !data.dept.isParent && data.services.length}
			<section class="block">
				<h2 class="block-h">Ещё в разделе «{data.dept.title}»</h2>
				<div class="chips">
					{#each data.services as s (s.href)}<a href={u(s.href)}>{s.title}</a>{/each}
				</div>
			</section>
		{/if}

		<!-- коллеги врача -->
		{#if data.related.length}
			<section class="block">
				<div class="block-head">
					<h2 class="block-h">Другие врачи отделения</h2>
					<a class="link-arrow" href={u('/specialisty-poliklinicheskogo-otdeleniya.html')}>Все врачи <Icon name="arrow" size={16} /></a>
				</div>
				<ul class="doc-grid">
					{#each data.related as d (d.href)}<li><DoctorCard doctor={d} /></li>{/each}
				</ul>
			</section>
		{/if}
	</article>

	<aside class="aside">
		<div class="book-card">
			<p class="bc-t">{isDoctor ? 'Запись к врачу' : 'Запись на приём'}</p>
			<a class="bc-phone" href="tel:{branch.phone}">{branch.phoneLabel}</a>
			<p class="bc-meta"><Icon name="pin" size={15} /> {isDoctor && data.profile.address ? data.profile.address : branch.address}</p>
			<p class="bc-meta"><Icon name="clock" size={15} /> {HOURS}</p>
			{#if isDoctor}
				<a class="btn btn-primary" href="#zapis">Записаться онлайн</a>
			{:else}
				<button class="btn btn-primary" onclick={() => openBooking()}>Записаться онлайн</button>
			{/if}
			<a class="btn btn-ghost" href={u('/online-consult.html')}>Онлайн-консультация</a>
		</div>

		{#if data.toc.length >= 3}
			<nav class="toc" aria-label="На этой странице">
				<p class="toc-h">На этой странице</p>
				<ul>
					{#each data.toc as t (t.id)}
						<li><a href="#{t.id}" class:on={activeToc === t.id}>{t.text}</a></li>
					{/each}
				</ul>
			</nav>
		{/if}
	</aside>
</div>
{/if}

<style>
	.progress {
		position: fixed;
		top: 0;
		left: 0;
		right: 0;
		height: 3px;
		background: linear-gradient(90deg, var(--blue), var(--orange));
		transform-origin: 0 50%;
		z-index: 40;
		pointer-events: none;
	}
	.page-head {
		background: linear-gradient(180deg, #f1f7fc, #fff);
		padding: 28px 0 32px;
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
	.crumbs a:hover {
		color: var(--blue-700);
		text-decoration: underline;
	}
	.crumbs span {
		color: var(--text);
		font-weight: 600;
	}
	.ph-row {
		display: flex;
		align-items: center;
		gap: 20px;
	}
	.ph-ic {
		flex: none;
		width: 68px;
		height: 68px;
		border-radius: 22px;
		display: grid;
		place-items: center;
		background: #fff;
		color: var(--blue-600);
		box-shadow: var(--shadow);
	}
	h1 {
		font-size: clamp(30px, 3.6vw, 46px);
		font-weight: 800;
		letter-spacing: -0.03em;
		max-width: 900px;
	}
	.ph-meta {
		display: flex;
		flex-wrap: wrap;
		gap: 8px 14px;
		align-items: center;
		margin-top: 8px;
		font-size: 14px;
		color: var(--muted);
	}
	.ph-meta:empty {
		display: none;
	}
	.ph-meta span {
		display: inline-flex;
		align-items: center;
		gap: 5px;
	}
	.ph-meta a {
		font-weight: 650;
	}
	.doc-hero {
		background: radial-gradient(90% 120% at 80% 0%, #e2f0fb 0%, #f4f8fc 45%, #fff 100%);
		padding: 36px 0 44px;
	}
	.dh-in {
		display: grid;
		grid-template-columns: 360px 1fr;
		gap: 48px;
		align-items: center;
	}
	.dh-photo {
		position: relative;
		aspect-ratio: 4 / 5;
		border-radius: 32px;
		overflow: hidden;
		background: linear-gradient(160deg, var(--blue-50), var(--blue-100));
		box-shadow: var(--shadow-lg);
	}
	.dh-photo img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		object-position: center 20%;
	}
	.ini {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		font-size: 80px;
		font-weight: 800;
		color: var(--blue-600);
	}
	.dh-role {
		font-size: 20px;
		color: var(--text);
		margin-top: 12px;
		max-width: 620px;
	}
	.dh-role:first-letter {
		text-transform: uppercase;
	}
	.dh-badges {
		list-style: none;
		margin: 18px 0 0;
		padding: 0;
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	.dh-badges li {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		background: #fff;
		border: 1px solid var(--blue-100);
		color: var(--blue-700);
		font-weight: 700;
		font-size: 14px;
		padding: 6px 12px;
		border-radius: var(--pill);
	}
	.dh-addr {
		display: flex;
		align-items: center;
		gap: 8px;
		margin-top: 16px;
		color: var(--muted);
	}
	.dh-addr :global(svg) {
		color: var(--blue);
	}
	.dh-actions {
		display: flex;
		gap: 12px;
		flex-wrap: wrap;
		margin-top: 26px;
	}
	.layout {
		display: grid;
		grid-template-columns: 250px minmax(0, 760px) 300px;
		gap: 44px;
		justify-content: space-between;
		align-items: start;
		padding-top: 12px;
		padding-bottom: 40px;
	}
	.layout.no-side {
		grid-template-columns: minmax(0, 860px) 300px;
	}
	.side {
		position: sticky;
		top: calc(var(--header-h) + 20px);
		max-height: calc(100vh - var(--header-h) - 40px);
		overflow: auto;
		scrollbar-width: thin;
	}
	.side-toggle {
		display: none;
	}
	.side-h,
	.toc-h {
		font-size: 13px;
		font-weight: 750;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--muted);
		margin: 0 0 8px 12px;
	}
	.side ul {
		list-style: none;
		margin: 0;
		padding: 0;
	}
	.side a {
		display: block;
		padding: 7px 12px;
		border-radius: 10px;
		color: #4a5563;
		text-decoration: none;
		font-size: 15px;
		line-height: 1.35;
		font-weight: 550;
		transition: background 0.15s, color 0.15s;
	}
	.side a:hover {
		background: var(--bg);
		color: var(--ink);
	}
	.side li.cur > a,
	.side a[aria-current='page'] {
		background: var(--blue-50);
		color: var(--blue-700);
		font-weight: 700;
	}
	.sub {
		margin: 4px 0 8px 12px !important;
		padding-left: 10px !important;
		border-left: 2px solid var(--blue-100);
	}
	.sub a {
		font-size: 14px;
		padding: 5px 10px;
	}
	.side li.cur .sub a[aria-current='page'] {
		background: none;
		color: var(--blue-700);
	}
	.content {
		min-width: 0;
	}
	.block {
		margin: 8px 0 40px;
	}
	.content > .block:first-child {
		margin-top: 0;
	}
	.block-head {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: 12px;
	}
	.block-h {
		font-size: 24px;
		margin-bottom: 16px;
	}
	.block-h .cnt {
		display: inline-grid;
		place-items: center;
		min-width: 30px;
		height: 30px;
		padding: 0 8px;
		margin-left: 6px;
		vertical-align: 3px;
		border-radius: var(--pill);
		background: var(--orange-50);
		color: var(--orange-600);
		font-size: 15px;
		font-weight: 800;
	}
	.svc {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
		gap: 10px;
	}
	.svc a {
		height: 100%;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
		padding: 14px 16px;
		border-radius: 16px;
		background: var(--bg);
		border: 1px solid transparent;
		color: var(--ink);
		font-weight: 650;
		font-size: 15px;
		line-height: 1.3;
		text-decoration: none;
		transition: all 0.2s var(--ease);
	}
	.svc a:hover {
		background: #fff;
		border-color: var(--blue-100);
		box-shadow: var(--shadow);
		color: var(--blue-700);
	}
	.svc :global(svg) {
		flex: none;
		color: var(--blue);
	}
	.book-inline {
		background: #fff;
		border: 1px solid var(--line);
		border-radius: var(--r-xl);
		padding: 24px 26px;
		box-shadow: var(--shadow);
		scroll-margin-top: calc(var(--header-h) + 20px);
	}
	.book-inline .block-h {
		margin-bottom: 4px;
	}
	.bi-s {
		color: var(--muted);
		margin-bottom: 16px;
	}
	.more-svc {
		margin-top: 14px;
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	.chips a {
		border: 1px solid var(--line);
		border-radius: var(--pill);
		padding: 7px 14px;
		font-size: 14px;
		font-weight: 600;
		color: var(--text);
		text-decoration: none;
	}
	.chips a:hover {
		border-color: var(--blue);
		color: var(--blue-700);
	}
	.doc-grid {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
		gap: 16px;
	}
	.doc-grid > li {
		min-width: 0;
	}
	.dl-tools {
		display: grid;
		gap: 14px;
		margin-bottom: 22px;
	}
	.dl-tabs .pill {
		text-decoration: none;
	}
	.dl-tabs .pill[aria-current='page'] {
		background: var(--ink);
		border-color: var(--ink);
		color: #fff;
	}
	.filter {
		display: flex;
		align-items: center;
		gap: 10px;
		background: var(--bg);
		border-radius: var(--pill);
		padding: 0 18px;
		color: var(--muted);
		max-width: 460px;
	}
	.filter:focus-within {
		box-shadow: 0 0 0 3px color-mix(in srgb, var(--blue) 25%, transparent);
		background: #fff;
	}
	.filter input {
		flex: 1;
		border: 0;
		outline: 0;
		background: transparent;
		font: inherit;
		height: 48px;
		color: var(--ink);
	}
	.price-filter {
		margin-bottom: 20px;
		max-width: none;
	}
	.empty {
		color: var(--muted);
		margin: 18px 0;
	}
	.hub {
		list-style: none;
		margin: 0 0 32px;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
		gap: 12px;
	}
	.hub a {
		height: 100%;
		display: grid;
		grid-template-columns: auto 1fr auto;
		align-items: center;
		gap: 14px;
		padding: 16px 18px;
		border-radius: 18px;
		border: 1px solid var(--line);
		background: #fff;
		color: var(--ink);
		font-weight: 700;
		text-decoration: none;
		transition: all 0.2s var(--ease);
	}
	.hub a:hover {
		border-color: var(--blue-100);
		box-shadow: var(--shadow);
		transform: translateY(-2px);
	}
	.hub-ic {
		width: 44px;
		height: 44px;
		border-radius: 14px;
		display: grid;
		place-items: center;
		background: var(--blue-50);
		color: var(--blue-600);
	}
	.hub-t {
		line-height: 1.3;
	}
	.news {
		list-style: none;
		margin: 0 0 32px;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
		gap: 16px;
	}
	.news a {
		height: 100%;
		display: flex;
		flex-direction: column;
		gap: 8px;
		padding: 14px 14px 18px;
		border-radius: 22px;
		background: var(--bg);
		color: var(--text);
		text-decoration: none;
		transition: all 0.2s var(--ease);
	}
	.news a:hover {
		background: #fff;
		box-shadow: var(--shadow);
	}
	.news img,
	.news-ph {
		width: 100%;
		aspect-ratio: 16 / 9;
		object-fit: cover;
		border-radius: 14px;
		margin-bottom: 6px;
	}
	.news-ph {
		display: grid;
		place-items: center;
		background: linear-gradient(135deg, var(--blue-50), var(--peach));
		color: var(--blue-600);
	}
	.news-t {
		font-weight: 750;
		color: var(--ink);
		font-size: 17px;
		line-height: 1.3;
	}
	.news-x {
		font-size: 14px;
		color: var(--muted);
		line-height: 1.5;
	}
	.news .link-arrow {
		margin-top: auto;
		padding-top: 6px;
		color: var(--blue-600);
		font-size: 15px;
	}
	.embed {
		margin-top: 24px;
	}
	.embed :global(.section) {
		padding: 0;
	}
	.embed :global(.layout) {
		grid-template-columns: 1fr;
	}
	.aside {
		position: sticky;
		top: calc(var(--header-h) + 20px);
		display: grid;
		gap: 20px;
	}
	.book-card {
		display: grid;
		gap: 8px;
		background: #fff;
		border: 1px solid var(--line);
		border-radius: var(--r-lg);
		padding: 22px;
		box-shadow: var(--shadow);
	}
	.bc-t {
		font-weight: 800;
		color: var(--ink);
		font-size: 18px;
	}
	.bc-phone {
		font-size: 22px;
		font-weight: 800;
		color: var(--ink);
		text-decoration: none;
		letter-spacing: -0.01em;
	}
	.bc-meta {
		display: flex;
		align-items: flex-start;
		gap: 6px;
		font-size: 14px;
		color: var(--muted);
	}
	.bc-meta :global(svg) {
		flex: none;
		margin-top: 3px;
	}
	.book-card .btn-primary {
		margin-top: 8px;
	}
	.toc ul {
		list-style: none;
		margin: 0;
		padding: 0;
		border-left: 2px solid var(--line);
	}
	.toc a {
		display: block;
		padding: 6px 14px;
		margin-left: -2px;
		border-left: 2px solid transparent;
		font-size: 14px;
		color: var(--muted);
		text-decoration: none;
		line-height: 1.35;
	}
	.toc a:hover {
		color: var(--ink);
	}
	.toc a.on {
		color: var(--blue-700);
		border-left-color: var(--blue);
		font-weight: 650;
	}
	@media (max-width: 1240px) {
		.layout,
		.layout.no-side {
			grid-template-columns: 230px minmax(0, 1fr);
			gap: 36px;
		}
		.layout.no-side {
			grid-template-columns: minmax(0, 1fr);
		}
		.aside {
			grid-column: -2;
			position: static;
			max-width: 520px;
		}
		.toc {
			display: none;
		}
	}
	@media (max-width: 900px) {
		.layout,
		.layout.no-side {
			grid-template-columns: minmax(0, 1fr);
			gap: 16px;
		}
		.side {
			position: static;
			max-height: none;
			overflow: visible;
		}
		.side-toggle {
			display: flex;
			width: 100%;
			align-items: center;
			justify-content: space-between;
			background: var(--bg);
			border: 0;
			border-radius: 14px;
			padding: 14px 16px;
			font-weight: 700;
			color: var(--ink);
		}
		.side-nav {
			display: none;
			padding-top: 8px;
		}
		.side-nav.open {
			display: block;
		}
		.page-head {
			padding: 18px 0 22px;
		}
		.ph-ic {
			width: 52px;
			height: 52px;
			border-radius: 16px;
		}
		.dh-in {
			grid-template-columns: 1fr;
			gap: 24px;
		}
		.dh-photo {
			max-width: 320px;
		}
		.dh-role {
			font-size: 17px;
		}
		.doc-grid {
			grid-template-columns: repeat(2, minmax(0, 1fr));
			gap: 10px;
		}
		.dl-tabs {
			flex-wrap: nowrap;
			overflow-x: auto;
			margin-inline: calc(var(--gutter) * -1);
			padding-inline: var(--gutter);
			scrollbar-width: none;
		}
		.dl-tabs .pill {
			flex: none;
		}
	}
</style>
