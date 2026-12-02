<script>
	import { u } from '#lib/url.js';
	import Seo from '#lib/components/Seo.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import Reviews from '#lib/home/Reviews.svelte';
	import Branches from '#lib/home/Branches.svelte';
	import { currentBranch, openBooking } from '#lib/state.svelte.js';
	import { HOURS } from '#lib/data/site.js';

	let { data } = $props();
	const branch = $derived(currentBranch());
	const current = $derived(data.sidebar.find((s) => s.href === data.path || s.children.some((c) => c.href === data.path)));
	let sideOpen = $state(false);
	let activeToc = $state('');

	// подсветка текущего раздела в оглавлении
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
</script>

<Seo title={data.seo.title} head={data.seo.head} />

<div class="page-head">
	<div class="container">
		<nav class="crumbs" aria-label="Навигационная цепочка">
			<a href={u('/')}>Главная</a>
			<Icon name="right" size={14} />
			{#if data.crumb}
				<a href={u(data.crumb.href)}>{data.crumb.title}</a>
				<Icon name="right" size={14} />
			{/if}
			<span aria-current="page">{data.h1}</span>
		</nav>
		<h1>{data.h1}</h1>
	</div>
</div>

<div class="container layout" class:no-side={!data.sidebar.length}>
	{#if data.sidebar.length}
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
		{#if data.html.trim()}
			<div class="prose">{@html data.html}</div>
		{/if}
		{#if data.reviews}
			<Reviews reviews={data.reviews} compact />
		{/if}
		{#if data.slug === 'kontakty'}
			<div class="embed"><Branches title={false} /></div>
		{/if}
	</article>

	<aside class="aside">
		<div class="book-card">
			<p class="bc-t">Запись на приём</p>
			<a class="bc-phone" href="tel:{branch.phone}">{branch.phoneLabel}</a>
			<p class="bc-meta"><Icon name="pin" size={15} /> {branch.address}</p>
			<p class="bc-meta"><Icon name="clock" size={15} /> {HOURS}</p>
			<button class="btn btn-primary" onclick={openBooking}>Записаться онлайн</button>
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

<style>
	.page-head {
		background: linear-gradient(180deg, #f1f7fc, #fff);
		padding: 28px 0 36px;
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
	h1 {
		font-size: clamp(30px, 3.6vw, 46px);
		font-weight: 800;
		letter-spacing: -0.03em;
		max-width: 900px;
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
		grid-template-columns: minmax(0, 820px) 300px;
	}

	/* боковое меню */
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

	/* контент */
	.content {
		background: #fff;
		min-width: 0;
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

	/* правая колонка */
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
	}
</style>
