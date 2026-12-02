<script>
	import { u } from '#lib/url.js';
	import { page } from '$app/state';
	import Icon from './Icon.svelte';
	import SearchBox from './SearchBox.svelte';
	import { ui, currentBranch, setBranch, openBooking, toggleA11y } from '#lib/state.svelte.js';
	import {
		branches, directions, directionGroups, mainNav, partnerSites, symptoms, HOURS, RESULTS_URL, AZ_HREF
	} from '#lib/data/site.js';

	let mega = $state(false);
	let branchOpen = $state(false);
	let scrolled = $state(false);
	let openGroup = $state('diag');
	let closeTimer;

	const branch = $derived(currentBranch());
	const grouped = directionGroups.map((g) => ({ ...g, items: directions.filter((d) => d.group === g.id) }));

	let openTimer;
	function openMega() {
		clearTimeout(closeTimer);
		clearTimeout(openTimer);
		openTimer = setTimeout(() => (mega = true), 140);
	}
	function keepMega() {
		clearTimeout(closeTimer);
	}
	function closeMegaSoon() {
		clearTimeout(openTimer);
		closeTimer = setTimeout(() => (mega = false), 180);
	}
	function toggleMega() {
		clearTimeout(openTimer);
		mega = !mega;
	}

	$effect(() => {
		// закрываем меню при переходе на другую страницу
		page.url.pathname;
		mega = false;
		ui.menu = false;
		ui.search = false;
	});

	$effect(() => {
		const onScroll = () => (scrolled = window.scrollY > 40);
		onScroll();
		window.addEventListener('scroll', onScroll, { passive: true });
		return () => window.removeEventListener('scroll', onScroll);
	});

	$effect(() => {
		document.body.style.overflow = ui.menu || ui.search ? 'hidden' : '';
	});

	function onkey(e) {
		if (e.key === 'Escape') {
			mega = false;
			branchOpen = false;
			ui.search = false;
			ui.menu = false;
		}
	}
</script>

<svelte:window onkeydown={onkey} onclick={() => (branchOpen = false)} />

<a class="skip" href="#content">Перейти к содержанию</a>

<!-- Верхняя полоска -->
<div class="topbar">
	<div class="container topbar-in">
		<div class="branch">
			<button
				class="branch-btn"
				aria-expanded={branchOpen}
				onclick={(e) => (e.stopPropagation(), (branchOpen = !branchOpen))}
			>
				<Icon name="pin" size={16} />
				<span>{branch.address}</span>
				<Icon name="down" size={16} />
			</button>
			{#if branchOpen}
				<ul class="branch-list" role="listbox" aria-label="Выбор филиала">
					{#each branches as b (b.id)}
						<li>
							<button
								role="option"
								aria-selected={b.id === ui.branchId}
								onclick={() => (setBranch(b.id), (branchOpen = false))}
							>
								<span class="b-addr">{b.address}</span>
								<span class="b-meta">{b.brand} · {b.phoneLabel}</span>
							</button>
						</li>
					{/each}
				</ul>
			{/if}
		</div>
		<span class="hours"><Icon name="clock" size={16} /> {HOURS}</span>
		<nav class="toplinks" aria-label="Сервисы">
			<a href={u(RESULTS_URL)} target="_blank" rel="noopener">Результаты анализов</a>
			<a href={u('/online-consult.html')}>Онлайн-консультация</a>
			<a href={u('/oplata.html')}>Онлайн-оплата</a>
			<button class="a11y-btn" onclick={toggleA11y} aria-pressed={ui.a11y}>
				<Icon name="eye" size={16} /> {ui.a11y ? 'Обычная версия' : 'Для слабовидящих'}
			</button>
		</nav>
	</div>
</div>

<!-- Основная шапка -->
<header class="header" class:scrolled class:mega-open={mega}>
	<div class="container header-in">
		<a class="logo" href={u('/')} aria-label="ИмиджЛаб — на главную">
			<img src={u('/img/logo.png')} alt="Медицинский центр ИмиджЛаб" width="179" height="41" />
		</a>

		<nav class="nav" aria-label="Основное меню">
			<button
				class="nav-link mega-trigger"
				class:on={mega}
				aria-expanded={mega}
				aria-controls="mega"
				onclick={toggleMega}
				onmouseenter={openMega}
				onmouseleave={closeMegaSoon}
			>
				Отделения <Icon name="down" size={16} />
			</button>
			{#each mainNav as item (item.title)}
				<a class="nav-link" href={u(item.href)} aria-current={page.url.pathname === u(item.href) ? 'page' : undefined}>{item.title}</a>
			{/each}
		</nav>

		<div class="actions">
			<button class="icon-btn" aria-label="Поиск" onclick={() => (ui.search = true)}>
				<Icon name="search" size={20} />
			</button>
			<a class="phone" href="tel:{branch.phone}">
				<span class="phone-num">{branch.phoneLabel}</span>
				<span class="phone-sub">{branch.short}</span>
			</a>
			<button class="btn btn-primary book" onclick={openBooking}>Записаться</button>
			<button class="icon-btn burger" aria-label="Открыть меню" onclick={() => (ui.menu = true)}>
				<Icon name="menu" size={22} />
			</button>
		</div>
	</div>

	<!-- Мега-меню -->
	{#if mega}
		<div
			class="mega"
			id="mega"
			role="region"
			aria-label="Отделения"
			onmouseenter={keepMega}
			onmouseleave={closeMegaSoon}
		>
			<div class="container mega-in">
				<div class="mega-cols">
					{#each grouped as g (g.id)}
						<div class="mega-col">
							<p class="mega-h">{g.title}</p>
							<ul>
								{#each g.items as d (d.href)}
									<li>
										<a href={u(d.href)}>
											<span class="mi"><Icon name={d.icon} size={18} /></span>
											{d.title}
										</a>
									</li>
								{/each}
							</ul>
						</div>
					{/each}
				</div>
				<aside class="mega-promo">
					<p class="mega-promo-t">Не знаете, к кому идти?</p>
					<p class="mega-promo-s">Выберите, что беспокоит, — подскажем направление</p>
					<div class="mega-sym">
						{#each symptoms.slice(0, 5) as s (s.label)}
							<a href={u(s.href)}>{s.label}</a>
						{/each}
					</div>
					<a class="mega-az" href={u(AZ_HREF)}><Icon name="list" size={16} /> Все услуги и заболевания А–Я</a>
					<button class="btn btn-primary btn-sm" onclick={openBooking}>Записаться онлайн</button>
				</aside>
			</div>
			<div class="mega-partners">
				<div class="container mega-partners-in">
					<span>Клиники группы:</span>
					{#each partnerSites as p (p.href)}
						<a href={u(p.href)} target="_blank" rel="noopener">{p.title} <Icon name="external" size={14} /></a>
					{/each}
				</div>
			</div>
		</div>
	{/if}
</header>

<!-- Поиск -->
{#if ui.search}
	<div class="overlay" role="presentation" onclick={() => (ui.search = false)}></div>
	<div class="search-dialog" role="dialog" aria-modal="true" aria-label="Поиск по сайту">
		<div class="search-dialog-head">
			<p>Поиск по сайту</p>
			<button class="icon-btn" aria-label="Закрыть" onclick={() => (ui.search = false)}><Icon name="x" /></button>
		</div>
		<SearchBox size="md" autofocus placeholder="Например: МРТ колена, гинеколог, справка" />
	</div>
{/if}

<!-- Мобильное меню -->
{#if ui.menu}
	<div class="drawer" role="dialog" aria-modal="true" aria-label="Меню">
		<div class="drawer-head">
			<a href={u('/')} class="logo"><img src={u('/img/logo.png')} alt="ИмиджЛаб" width="150" height="34" /></a>
			<button class="icon-btn" aria-label="Закрыть меню" onclick={() => (ui.menu = false)}><Icon name="x" /></button>
		</div>
		<div class="drawer-body">
			<button class="drawer-search" onclick={() => ((ui.menu = false), (ui.search = true))}>
				<Icon name="search" size={18} /> Врач, услуга или анализ
			</button>

			<p class="drawer-h">Отделения</p>
			{#each grouped as g (g.id)}
				<div class="acc">
					<button class="acc-btn" aria-expanded={openGroup === g.id} onclick={() => (openGroup = openGroup === g.id ? '' : g.id)}>
						{g.title} <span class="cnt">{g.items.length}</span> <Icon name="down" size={18} />
					</button>
					{#if openGroup === g.id}
						<ul class="acc-list">
							{#each g.items as d (d.href)}
								<li><a href={u(d.href)}><Icon name={d.icon} size={18} /> {d.title}</a></li>
							{/each}
						</ul>
					{/if}
				</div>
			{/each}

			<p class="drawer-h">Пациентам</p>
			<ul class="drawer-links">
				{#each mainNav as item (item.title)}
					<li><a href={u(item.href)}>{item.title}</a></li>
				{/each}
				<li><a href={u('/online-consult.html')}>Онлайн-консультация</a></li>
				<li><a href={u('/oplata.html')}>Онлайн-оплата</a></li>
				<li><a href={u(RESULTS_URL)} target="_blank" rel="noopener">Результаты анализов</a></li>
			</ul>

			<p class="drawer-h">Филиал</p>
			<div class="drawer-branches">
				{#each branches as b (b.id)}
					<button class:on={b.id === ui.branchId} onclick={() => setBranch(b.id)}>
						<span>{b.address}</span><small>{b.phoneLabel}</small>
					</button>
				{/each}
			</div>

			<button class="a11y-btn drawer-a11y" onclick={toggleA11y} aria-pressed={ui.a11y}>
				<Icon name="eye" size={18} /> {ui.a11y ? 'Обычная версия' : 'Версия для слабовидящих'}
			</button>
		</div>
		<div class="drawer-foot">
			<a class="btn btn-ghost" href="tel:{branch.phone}"><Icon name="phone" size={18} /> Позвонить</a>
			<button class="btn btn-primary" onclick={openBooking}>Записаться</button>
		</div>
	</div>
{/if}

<style>
	.skip {
		position: absolute;
		left: 12px;
		top: -60px;
		z-index: 100;
		background: var(--ink);
		color: #fff;
		padding: 10px 16px;
		border-radius: 10px;
	}
	.skip:focus {
		top: 12px;
	}

	/* topbar */
	.topbar {
		background: var(--bg);
		font-size: 14px;
		color: var(--muted);
		position: relative;
		z-index: 31;
	}
	.topbar-in {
		display: flex;
		align-items: center;
		gap: 28px;
		height: 40px;
	}
	.branch {
		position: relative;
	}
	.branch-btn,
	.a11y-btn {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		background: none;
		border: 0;
		padding: 0;
		color: var(--text);
		font-weight: 600;
		font-size: 14px;
	}
	.branch-btn:hover,
	.a11y-btn:hover {
		color: var(--blue-700);
	}
	.branch-list {
		position: absolute;
		top: calc(100% + 8px);
		left: -12px;
		list-style: none;
		margin: 0;
		padding: 8px;
		background: #fff;
		border: 1px solid var(--line);
		border-radius: 18px;
		box-shadow: var(--shadow-lg);
		width: 320px;
		z-index: 50;
	}
	.branch-list button {
		display: grid;
		width: 100%;
		text-align: left;
		background: none;
		border: 0;
		padding: 10px 12px;
		border-radius: 12px;
	}
	.branch-list button:hover,
	.branch-list button[aria-selected='true'] {
		background: var(--blue-50);
	}
	.b-addr {
		font-weight: 650;
		color: var(--ink);
	}
	.b-meta {
		font-size: 13px;
		color: var(--muted);
	}
	.hours {
		display: inline-flex;
		align-items: center;
		gap: 6px;
	}
	.toplinks {
		margin-left: auto;
		display: flex;
		align-items: center;
		gap: 22px;
	}
	.toplinks a {
		color: var(--muted);
		text-decoration: none;
		font-weight: 550;
	}
	.toplinks a:hover {
		color: var(--blue-700);
	}

	/* header */
	.header {
		position: sticky;
		top: 0;
		z-index: 30;
		background: rgba(255, 255, 255, 0.92);
		backdrop-filter: saturate(1.4) blur(14px);
		border-bottom: 1px solid transparent;
		transition: box-shadow 0.25s, border-color 0.25s;
	}
	.header.scrolled,
	.header.mega-open {
		border-color: var(--line);
		box-shadow: 0 8px 30px -20px rgba(15, 45, 70, 0.4);
	}
	.header-in {
		display: flex;
		align-items: center;
		gap: 28px;
		height: var(--header-h);
	}
	.logo img {
		width: 168px;
		height: auto;
	}
	.nav {
		display: flex;
		align-items: center;
		gap: 4px;
	}
	.nav-link {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		padding: 8px 12px;
		border-radius: var(--pill);
		color: var(--ink);
		font-weight: 650;
		font-size: 16px;
		text-decoration: none;
		background: none;
		border: 0;
		transition: background 0.2s, color 0.2s;
	}
	.nav-link:hover,
	.nav-link.on,
	.nav-link[aria-current='page'] {
		background: var(--blue-50);
		color: var(--blue-700);
	}
	.mega-trigger :global(svg) {
		transition: transform 0.2s;
	}
	.mega-trigger.on :global(svg) {
		transform: rotate(180deg);
	}
	.actions {
		margin-left: auto;
		display: flex;
		align-items: center;
		gap: 14px;
	}
	.icon-btn {
		display: grid;
		place-items: center;
		width: 44px;
		height: 44px;
		border-radius: 50%;
		border: 0;
		background: var(--bg);
		color: var(--ink);
		transition: background 0.2s;
	}
	.icon-btn:hover {
		background: var(--blue-50);
		color: var(--blue-700);
	}
	.phone {
		display: grid;
		text-decoration: none;
		line-height: 1.2;
		text-align: right;
	}
	.phone-num {
		font-weight: 800;
		color: var(--ink);
		font-size: 17px;
		letter-spacing: -0.01em;
	}
	.phone-sub {
		font-size: 13px;
		color: var(--muted);
	}
	.burger {
		display: none;
	}

	/* mega */
	.mega {
		position: absolute;
		left: 0;
		right: 0;
		top: 100%;
		background: #fff;
		border-bottom: 1px solid var(--line);
		box-shadow: 0 40px 60px -40px rgba(15, 45, 70, 0.35);
		animation: drop 0.22s var(--ease);
	}
	@keyframes drop {
		from {
			opacity: 0;
			transform: translateY(-6px);
		}
	}
	.mega-in {
		display: grid;
		grid-template-columns: 1fr 300px;
		gap: 40px;
		padding-block: 32px;
	}
	.mega-cols {
		columns: 3;
		column-gap: 32px;
	}
	.mega-col {
		break-inside: avoid;
		margin-bottom: 24px;
	}
	.mega-h {
		font-size: 13px;
		font-weight: 750;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--muted);
		margin-bottom: 10px;
	}
	.mega ul {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 2px;
	}
	.mega ul a {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 7px 8px;
		margin-left: -8px;
		border-radius: 12px;
		text-decoration: none;
		color: var(--ink);
		font-weight: 600;
		font-size: 15px;
		line-height: 1.3;
	}
	.mega ul a:hover {
		background: var(--blue-50);
		color: var(--blue-700);
	}
	.mi {
		width: 32px;
		height: 32px;
		flex: none;
		border-radius: 10px;
		display: grid;
		place-items: center;
		background: var(--blue-50);
		color: var(--blue-600);
	}
	.mega-promo {
		background: linear-gradient(160deg, var(--blue-50), #fff 70%);
		border: 1px solid var(--blue-100);
		border-radius: var(--r-lg);
		padding: 24px;
		align-self: start;
	}
	.mega-promo-t {
		font-weight: 800;
		font-size: 20px;
		color: var(--ink);
	}
	.mega-promo-s {
		color: var(--muted);
		font-size: 14px;
		margin: 4px 0 14px;
	}
	.mega-sym {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
		margin-bottom: 18px;
	}
	.mega-sym a {
		font-size: 13px;
		font-weight: 650;
		background: #fff;
		border: 1px solid var(--line);
		border-radius: var(--pill);
		padding: 5px 11px;
		text-decoration: none;
		color: var(--text);
	}
	.mega-sym a:hover {
		border-color: var(--blue);
		color: var(--blue-700);
	}
	.mega-az {
		display: flex;
		align-items: center;
		gap: 8px;
		margin: -6px 0 16px;
		font-size: 14px;
		font-weight: 750;
		color: var(--blue-700);
		text-decoration: none;
	}
	.mega-az:hover {
		text-decoration: underline;
	}
	.mega-partners {
		background: var(--bg);
		font-size: 14px;
	}
	.mega-partners-in {
		display: flex;
		gap: 18px;
		align-items: center;
		flex-wrap: wrap;
		padding-block: 12px;
		color: var(--muted);
	}
	.mega-partners a {
		display: inline-flex;
		align-items: center;
		gap: 3px;
		font-weight: 650;
		text-decoration: none;
	}

	/* search dialog */
	.overlay {
		position: fixed;
		inset: 0;
		background: rgba(10, 25, 38, 0.45);
		backdrop-filter: blur(3px);
		z-index: 60;
		animation: fade 0.2s;
	}
	@keyframes fade {
		from {
			opacity: 0;
		}
	}
	.search-dialog {
		position: fixed;
		z-index: 61;
		top: 10vh;
		left: 50%;
		transform: translateX(-50%);
		width: min(680px, calc(100vw - 24px));
		background: #fff;
		border-radius: 24px;
		padding: 18px 20px 20px;
		box-shadow: var(--shadow-lg);
		animation: drop 0.22s var(--ease);
		max-height: 80vh;
		overflow: auto;
	}
	.search-dialog-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-bottom: 10px;
		font-weight: 750;
		color: var(--ink);
	}

	/* drawer */
	.drawer {
		position: fixed;
		inset: 0;
		z-index: 70;
		background: #fff;
		display: flex;
		flex-direction: column;
		animation: slide 0.25s var(--ease);
	}
	@keyframes slide {
		from {
			transform: translateX(30px);
			opacity: 0;
		}
	}
	.drawer-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 12px 18px;
		border-bottom: 1px solid var(--line);
	}
	.drawer-head img {
		width: 150px;
	}
	.drawer-body {
		flex: 1;
		overflow: auto;
		padding: 16px 18px 24px;
	}
	.drawer-search {
		width: 100%;
		display: flex;
		align-items: center;
		gap: 10px;
		background: var(--bg);
		border: 0;
		border-radius: var(--pill);
		padding: 14px 18px;
		color: var(--muted);
		font-size: 16px;
	}
	.drawer-h {
		font-size: 13px;
		font-weight: 750;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--muted);
		margin: 24px 0 8px;
	}
	.acc {
		border-bottom: 1px solid var(--line);
	}
	.acc-btn {
		width: 100%;
		display: flex;
		align-items: center;
		gap: 8px;
		background: none;
		border: 0;
		padding: 14px 0;
		font-size: 18px;
		font-weight: 700;
		color: var(--ink);
		text-align: left;
	}
	.acc-btn :global(svg) {
		margin-left: auto;
		transition: transform 0.2s;
	}
	.acc-btn[aria-expanded='true'] :global(svg) {
		transform: rotate(180deg);
	}
	.cnt {
		font-size: 13px;
		color: var(--muted);
		background: var(--bg);
		border-radius: var(--pill);
		padding: 1px 8px;
	}
	.acc-list,
	.drawer-links {
		list-style: none;
		margin: 0;
		padding: 0 0 10px;
	}
	.acc-list a {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 10px 4px;
		color: var(--text);
		text-decoration: none;
		font-weight: 600;
	}
	.acc-list :global(svg) {
		color: var(--blue);
	}
	.drawer-links a {
		display: block;
		padding: 10px 0;
		font-size: 17px;
		font-weight: 650;
		color: var(--ink);
		text-decoration: none;
	}
	.drawer-branches {
		display: grid;
		gap: 8px;
	}
	.drawer-branches button {
		display: grid;
		text-align: left;
		background: var(--bg);
		border: 1.5px solid transparent;
		border-radius: 14px;
		padding: 10px 14px;
	}
	.drawer-branches button.on {
		border-color: var(--blue);
		background: var(--blue-50);
	}
	.drawer-branches small {
		color: var(--muted);
	}
	.drawer-a11y {
		margin-top: 24px;
		font-size: 16px;
	}
	.drawer-foot {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 10px;
		padding: 12px 18px calc(12px + env(safe-area-inset-bottom));
		border-top: 1px solid var(--line);
	}

	@media (max-width: 1180px) {
		.phone-sub {
			display: none;
		}
		.nav-link {
			padding: 8px 9px;
			font-size: 15px;
		}
		.header-in {
			gap: 16px;
		}
	}
	@media (max-width: 1040px) {
		.phone {
			display: none;
		}
	}
	@media (max-width: 900px) {
		.topbar,
		.nav,
		.book {
			display: none;
		}
		.burger {
			display: grid;
		}
		.phone {
			display: none;
		}
		.logo img {
			width: 140px;
		}
		.actions {
			gap: 8px;
		}
	}
</style>
