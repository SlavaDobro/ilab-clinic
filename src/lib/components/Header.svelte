<script>
	// Шапка в духе «Пульса»: нижний край шапки — изолиния кардиограммы.
	// Под пунктом меню, на который навели (или под текущим разделом), линия делает удар,
	// а синяя полоса вдоль изолинии показывает, сколько страницы прочитано.
	// На компьютере при прокрутке шапка становится ниже (без сдвига страницы: часть её уезжает за край экрана),
	// на телефоне — прячется при прокрутке вниз и возвращается при прокрутке вверх.
	// Мобильное меню — полноэкранная «ночная» панель, раскрывается кругом из кнопки, которой его открыли.
	import { tick, untrack } from 'svelte';
	import { slide } from 'svelte/transition';
	import { expoOut, cubicOut } from 'svelte/easing';
	import { u } from '#lib/url.js';
	import { page } from '$app/state';
	import Icon from './Icon.svelte';
	import Logo from './Logo.svelte';
	import SearchBox from './SearchBox.svelte';
	import { motionAllowed } from '#lib/ecg.js';
	import { ui, currentBranch, setBranch, openBooking, toggleA11y } from '#lib/state.svelte.js';
	import {
		branches, directions, directionGroups, mainNav, partnerSites, symptoms, HOURS, RESULTS_URL, AZ_HREF
	} from '#lib/data/site.js';

	let mega = $state(false);
	let branchOpen = $state(false);
	let scrolled = $state(false);
	let hidden = $state(false);
	let depsOpen = $state(false);
	let openGroup = $state('');
	let blipX = $state(0);
	let blipOn = $state(false);
	let blipJump = $state(false);

	let headerEl = $state();
	let navEl = $state();
	let progEl = $state();
	let blipPath = $state();
	let burgerEl = $state();
	let menuEl = $state();
	let closeBtn = $state();

	const branch = $derived(currentBranch());
	const grouped = directionGroups.map((g) => ({ ...g, items: directions.filter((d) => d.group === g.id) }));
	const secondary = [
		{ title: 'Результаты анализов', href: RESULTS_URL, icon: 'tube', ext: true },
		{ title: 'Онлайн-консультация', href: '/online-consult.html', icon: 'video' },
		{ title: 'Онлайн-оплата', href: '/oplata.html', icon: 'card' }
	];

	/* ---------- мега-меню ---------- */
	let openTimer;
	let closeTimer;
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

	/* ---------- переход на другую страницу закрывает всё ---------- */
	let opener = null; // кнопка, которой открыли мобильное меню, — вернём на неё фокус
	$effect(() => {
		page.url.pathname;
		opener = null;
		mega = false;
		ui.menu = false;
		ui.search = false;
	});

	/* ---------- прокрутка: сжатие, прятанье на телефоне, полоса прочитанного ---------- */
	$effect(() => {
		let raf = 0;
		let lastY = window.scrollY;
		const narrow = matchMedia('(max-width: 900px)');
		const update = () => {
			raf = 0;
			const y = window.scrollY;
			// шапка «прилипла», когда её верх ушёл за край экрана (на компьютере top: -16px)
			const top = headerEl.getBoundingClientRect().top;
			scrolled = narrow.matches ? y > 8 : top < -10;
			const max = document.documentElement.scrollHeight - innerHeight;
			if (progEl) progEl.style.transform = `scaleX(${max > 0 ? Math.min(1, y / max) : 0})`;
			if (!narrow.matches || y < 140 || ui.menu || ui.search || mega) hidden = false;
			else if (y > lastY + 8) hidden = true;
			else if (y < lastY - 8) hidden = false;
			if (Math.abs(y - lastY) > 8) lastY = y;
		};
		const onScroll = () => {
			if (!raf) raf = requestAnimationFrame(update);
		};
		untrack(update);
		window.addEventListener('scroll', onScroll, { passive: true });
		window.addEventListener('resize', onScroll, { passive: true });
		return () => {
			cancelAnimationFrame(raf);
			window.removeEventListener('scroll', onScroll);
			window.removeEventListener('resize', onScroll);
		};
	});

	/* ---------- удар под пунктом меню ---------- */
	let blipTarget = null;
	function moveBlip(el) {
		if (!el || !headerEl) return;
		const a = el.getBoundingClientRect();
		const h = headerEl.getBoundingClientRect();
		if (!a.width) return;
		const x = a.left - h.left + a.width / 2;
		if (!blipOn) {
			// из скрытого состояния — появляемся на месте, без проезда через всю шапку
			blipJump = true;
			requestAnimationFrame(() => requestAnimationFrame(() => (blipJump = false)));
		}
		const changed = el !== blipTarget;
		blipTarget = el;
		blipX = x;
		blipOn = true;
		if (changed && motionAllowed() && blipPath?.animate) {
			blipPath.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], {
				duration: 620,
				delay: 120,
				easing: 'cubic-bezier(0.45, 0, 0.2, 1)',
				fill: 'backwards'
			});
		}
	}
	function restBlip() {
		const el = mega ? navEl?.querySelector('.mega-trigger') : navEl?.querySelector('[aria-current="page"]');
		if (el) moveBlip(el);
		else {
			blipOn = false;
			blipTarget = null;
		}
	}
	function navFocusOut(e) {
		if (!navEl?.contains(e.relatedTarget)) restBlip();
	}
	$effect(() => {
		page.url.pathname;
		mega;
		tick().then(restBlip);
	});
	$effect(() => {
		const onResize = () => restBlip();
		window.addEventListener('resize', onResize, { passive: true });
		document.fonts?.ready.then(restBlip);
		return () => window.removeEventListener('resize', onResize);
	});

	/* ---------- мобильное меню ---------- */
	// где пользователь коснулся экрана последний раз — оттуда круг и раскрывается
	let lastPointer = { x: 0, y: 0, t: -1e9, el: null };
	function onPointerDown(e) {
		lastPointer = { x: e.clientX, y: e.clientY, t: performance.now(), el: e.target?.closest?.('button, a') };
	}
	function origin() {
		if (performance.now() - lastPointer.t < 1500) return lastPointer;
		const r = burgerEl?.getBoundingClientRect();
		return r && r.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : { x: innerWidth - 36, y: 32 };
	}
	/** круг раскрывается из точки касания; при уменьшенном движении — только плавное появление */
	function circle(node, { dir }) {
		if (!motionAllowed()) return { duration: dir === 'in' ? 160 : 120, css: (t) => `opacity: ${t}` };
		const { x, y } = origin();
		const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + 4;
		return {
			duration: dir === 'in' ? 560 : 340,
			easing: dir === 'in' ? expoOut : cubicOut,
			css: (t) => `clip-path: circle(${(t * r).toFixed(1)}px at ${x.toFixed(0)}px ${y.toFixed(0)}px)`
		};
	}
	const reveal = (node) => slide(node, { duration: motionAllowed() ? 280 : 0, easing: cubicOut });

	function closeMenu() {
		ui.menu = false;
	}

	// фокус: при открытии — на кнопку «Закрыть», при закрытии — обратно на кнопку, которой открыли
	let wasOpen = false;
	$effect(() => {
		const open = ui.menu;
		untrack(() => {
			if (open && !wasOpen) {
				const a = document.activeElement;
				const tapped = performance.now() - lastPointer.t < 1500 ? lastPointer.el : null;
				opener = a instanceof HTMLElement && a !== document.body ? a : tapped || burgerEl;
				depsOpen = false;
				openGroup = '';
				tick().then(() => closeBtn?.focus({ preventScroll: true }));
			} else if (!open && wasOpen) {
				const o = opener;
				opener = null;
				if (o?.isConnected && o.offsetParent !== null && !ui.booking && !ui.search) o.focus({ preventScroll: true });
			}
			wasOpen = open;
		});
	});

	// Tab не выходит за пределы открытого меню
	function trap(e) {
		if (e.key !== 'Tab' || !menuEl) return;
		const items = [...menuEl.querySelectorAll('a[href], button:not([disabled]), input, [tabindex]:not([tabindex="-1"])')].filter(
			(el) => el.offsetParent !== null
		);
		if (!items.length) return;
		const first = items[0];
		const last = items[items.length - 1];
		if (e.shiftKey && document.activeElement === first) {
			e.preventDefault();
			last.focus();
		} else if (!e.shiftKey && document.activeElement === last) {
			e.preventDefault();
			first.focus();
		}
	}

	// меню только для узких экранов: если окно расширили — закрываем
	$effect(() => {
		const mq = matchMedia('(min-width: 901px)');
		const onChange = () => mq.matches && (ui.menu = false);
		mq.addEventListener('change', onChange);
		return () => mq.removeEventListener('change', onChange);
	});

	// пока открыто меню, поиск или запись — страница под ними не прокручивается
	$effect(() => {
		const lock = ui.menu || ui.search || ui.booking;
		document.documentElement.classList.toggle('scroll-locked', lock);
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

<svelte:window onkeydown={onkey} onclick={() => (branchOpen = false)} onpointerdowncapture={onPointerDown} />

<a class="skip" href="#content">Перейти к содержанию</a>

<!-- Верхняя полоска (компьютер) -->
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
<header class="header" class:scrolled class:hide={hidden} class:mega-open={mega} bind:this={headerEl} onfocusin={() => (hidden = false)}>
	<div class="container header-in">
		<a class="logo" href={u('/')} aria-label="ИмиджЛаб — на главную">
			<Logo />
		</a>

		<nav class="nav" aria-label="Основное меню" bind:this={navEl} onmouseleave={restBlip} onfocusout={navFocusOut}>
			<button
				class="nav-link mega-trigger"
				style="--i:0"
				class:on={mega}
				aria-expanded={mega}
				aria-controls="mega"
				onclick={toggleMega}
				onmouseenter={(e) => (openMega(), moveBlip(e.currentTarget))}
				onfocus={(e) => moveBlip(e.currentTarget)}
				onmouseleave={closeMegaSoon}
			>
				Отделения <Icon name="down" size={16} />
			</button>
			{#each mainNav as item, i (item.title)}
				<a
					class="nav-link"
					style="--i:{i + 1}"
					href={u(item.href)}
					aria-current={page.url.pathname === u(item.href) ? 'page' : undefined}
					onmouseenter={(e) => moveBlip(e.currentTarget)}
					onfocus={(e) => moveBlip(e.currentTarget)}>{item.title}</a
				>
			{/each}
		</nav>

		<div class="actions">
			<button class="icon-btn search-btn" aria-label="Поиск по сайту" onclick={() => (ui.search = true)}>
				<Icon name="search" size={20} />
			</button>
			<a class="phone" href="tel:{branch.phone}">
				<span class="phone-ic" aria-hidden="true"><Icon name="phone" size={18} /></span>
				<span class="phone-txt">
					<span class="phone-num">{branch.phoneLabel}</span>
					<span class="phone-sub">{branch.short}</span>
				</span>
			</a>
			<button class="btn btn-primary book" onclick={() => openBooking()}>
				<svg class="book-ic" viewBox="0 0 24 14" width="24" height="14" aria-hidden="true" focusable="false">
					<path pathLength="1" d="M1 8.5h6l1.6-2.6 2.1 5.6 2.6-10 2.4 8.4 1.5-1.4H23" />
				</svg>
				Записаться
			</button>
			<button
				class="icon-btn burger"
				aria-label="Меню"
				aria-expanded={ui.menu}
				aria-controls="mobile-menu"
				bind:this={burgerEl}
				onclick={() => (ui.menu = true)}
			>
				<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">
					<path d="M4 6.5h16" />
					<path d="M4 12h5.2l1.4-2.4 2 5 1.6-2.6H20" />
					<path d="M4 17.5h16" />
				</svg>
			</button>
		</div>
	</div>

	<!-- Изолиния: полоса прочитанного и удар под пунктом меню -->
	<div class="baseline" aria-hidden="true">
		<span class="prog" bind:this={progEl}></span>
		<svg
			class="blip"
			class:on={blipOn}
			class:jump={blipJump}
			style="transform: translateX({blipX - 32}px)"
			viewBox="0 0 64 22"
			width="64"
			height="22"
			focusable="false"
		>
			<defs>
				<linearGradient id="blip-fade" x1="0" x2="1" y1="0" y2="0">
					<stop offset="0" stop-color="var(--orange)" stop-opacity="0" />
					<stop offset="0.28" stop-color="var(--orange)" />
					<stop offset="0.72" stop-color="var(--orange)" />
					<stop offset="1" stop-color="var(--orange)" stop-opacity="0" />
				</linearGradient>
			</defs>
			<rect class="mask" x="20" y="9.5" width="24" height="3" />
			<path
				bind:this={blipPath}
				pathLength="1"
				d="M0 10.5H21L23.6 7.6L26.2 14.2L30.4 1.6L34.2 17.6L36.8 10.5H64"
				stroke="url(#blip-fade)"
			/>
		</svg>
	</div>

	<!-- Мега-меню -->
	{#if mega}
		<div class="mega" id="mega" role="region" aria-label="Отделения" onmouseenter={keepMega} onmouseleave={closeMegaSoon}>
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
					<button class="btn btn-primary btn-sm" onclick={() => openBooking()}>Записаться онлайн</button>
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
			<button class="icon-btn" aria-label="Закрыть поиск" onclick={() => (ui.search = false)}><Icon name="x" /></button>
		</div>
		<SearchBox size="md" autofocus placeholder="Например: МРТ колена, гинеколог, справка" />
	</div>
{/if}

<!-- Мобильное меню: полноэкранная панель -->
{#if ui.menu}
	<div
		id="mobile-menu"
		class="mm"
		role="dialog"
		aria-modal="true"
		aria-label="Меню сайта"
		bind:this={menuEl}
		onkeydown={trap}
		in:circle={{ dir: 'in' }}
		out:circle={{ dir: 'out' }}
	>
		<div class="mm-head">
			<a class="mm-logo" href={u('/')} aria-label="ИмиджЛаб — на главную"><Logo tone="dark" intro={false} /></a>
			<button class="mm-close" aria-label="Закрыть меню" bind:this={closeBtn} onclick={closeMenu}>
				<Icon name="x" size={24} />
			</button>
		</div>
		<!-- линия пульса — разделитель, дорисовывается при открытии -->
		<div class="mm-line" aria-hidden="true">
			<span class="seg a"></span>
			<svg viewBox="0 0 96 34" width="96" height="34" focusable="false">
				<path pathLength="1" d="M0 22H30L34 17L38 28L45 3L51 32L55 22H96" />
			</svg>
			<span class="seg b"></span>
		</div>

		<div class="mm-body">
			<button class="mm-search mm-row" style="--i:0" onclick={() => ((ui.menu = false), (ui.search = true))}>
				<Icon name="search" size={20} /> Врач, услуга или анализ
			</button>

			<ul class="mm-nav">
				<li class="mm-row" style="--i:1">
					<button class="mm-big" aria-expanded={depsOpen} aria-controls="mm-deps" onclick={() => (depsOpen = !depsOpen)}>
						Отделения <span class="chev"><Icon name="down" size={22} /></span>
					</button>
					{#if depsOpen}
						<div class="mm-deps" id="mm-deps" transition:reveal>
							{#each grouped as g (g.id)}
								<div class="acc">
									<button
										class="acc-btn"
										aria-expanded={openGroup === g.id}
										onclick={() => (openGroup = openGroup === g.id ? '' : g.id)}
									>
										{g.title} <span class="cnt">{g.items.length}</span>
										<span class="chev"><Icon name="down" size={18} /></span>
									</button>
									{#if openGroup === g.id}
										<ul class="acc-list" transition:reveal>
											{#each g.items as d (d.href)}
												<li><a href={u(d.href)}><Icon name={d.icon} size={18} /> {d.title}</a></li>
											{/each}
										</ul>
									{/if}
								</div>
							{/each}
							<a class="mm-az" href={u(AZ_HREF)}><Icon name="list" size={18} /> Все услуги и заболевания А–Я</a>
						</div>
					{/if}
				</li>
				{#each mainNav as item, i (item.title)}
					<li class="mm-row" style="--i:{i + 2}">
						<a
							class="mm-big"
							href={u(item.href)}
							aria-current={page.url.pathname === u(item.href) ? 'page' : undefined}
						>
							{item.title} <span class="arr"><Icon name="arrow" size={20} /></span>
						</a>
					</li>
				{/each}
			</ul>

			<ul class="mm-sec mm-row" style="--i:{mainNav.length + 2}">
				{#each secondary as s (s.href)}
					<li>
						<a href={u(s.href)} target={s.ext ? '_blank' : undefined} rel={s.ext ? 'noopener' : undefined}>
							<Icon name={s.icon} size={20} /> {s.title}
							{#if s.ext}<span class="ext"><Icon name="external" size={16} /></span>{/if}
						</a>
					</li>
				{/each}
			</ul>

			<div class="mm-row" style="--i:{mainNav.length + 3}">
				<p class="mm-h" id="mm-branch-h">Филиал для записи и звонка</p>
				<div class="mm-branches" role="group" aria-labelledby="mm-branch-h">
					{#each branches as b (b.id)}
						<button class="chip" aria-pressed={b.id === ui.branchId} onclick={() => setBranch(b.id)}>
							<span class="chip-a">{b.address}</span>
							<span class="chip-m">{b.brand} · {b.phoneLabel}</span>
						</button>
					{/each}
				</div>
			</div>

			<div class="mm-row mm-misc" style="--i:{mainNav.length + 4}">
				<p class="mm-hours"><Icon name="clock" size={18} /> {HOURS}</p>
				<button class="mm-a11y" onclick={toggleA11y} aria-pressed={ui.a11y}>
					<Icon name="eye" size={20} /> {ui.a11y ? 'Обычная версия сайта' : 'Версия для слабовидящих'}
				</button>
			</div>
		</div>

		<div class="mm-foot">
			<a class="btn mm-call" href="tel:{branch.phone}"><Icon name="phone" size={18} /> {branch.phoneLabel}</a>
			<button class="btn btn-primary" onclick={() => openBooking()}>Записаться</button>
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

	/* ================= Верхняя полоска ================= */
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
		min-height: 32px;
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

	/* ================= Шапка ================= */
	.header {
		--ease-s: cubic-bezier(0.2, 0, 0, 1);
		position: sticky;
		/* при прокрутке верхние 16px уезжают за край — шапка «становится ниже» без сдвига страницы */
		top: -16px;
		z-index: 30;
		height: var(--header-h);
		background: #fff;
		transition:
			box-shadow 0.3s ease-out,
			translate 0.35s var(--ease-s);
	}
	.header.scrolled {
		box-shadow: 0 14px 30px -22px rgba(15, 45, 70, 0.35);
	}
	.header-in {
		display: flex;
		align-items: center;
		gap: 28px;
		height: 100%;
		transition: translate 0.35s var(--ease-s);
	}
	.scrolled .header-in {
		translate: 0 8px;
	}
	.logo {
		flex: none;
		display: block;
		border-radius: 12px;
		text-decoration: none;
		transform-origin: 0 50%;
		transition: scale 0.35s var(--ease-s);
	}
	.scrolled .logo {
		scale: 0.9;
	}

	/* --- меню --- */
	.nav {
		display: flex;
		align-items: center;
		gap: 2px;
	}
	.nav-link {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		min-height: 44px;
		padding: 0 12px;
		border-radius: var(--pill);
		color: var(--ink);
		font-weight: 650;
		font-size: 16px;
		text-decoration: none;
		background: none;
		border: 0;
		transition: color 0.15s ease-out;
	}
	.nav-link:hover,
	.nav-link.on,
	.nav-link[aria-current='page'] {
		color: var(--blue-700);
	}
	.nav-link[aria-current='page'] {
		text-decoration: underline;
		text-decoration-thickness: 2px;
		text-underline-offset: 6px;
		text-decoration-color: color-mix(in srgb, var(--blue) 35%, transparent);
	}
	.mega-trigger :global(svg) {
		transition: rotate 0.2s ease-out;
	}
	.mega-trigger.on :global(svg) {
		rotate: 180deg;
	}

	/* --- действия --- */
	.actions {
		margin-left: auto;
		display: flex;
		align-items: center;
		gap: 12px;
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
		transition:
			background-color 0.15s ease-out,
			color 0.15s ease-out;
	}
	@media (hover: hover) {
		.icon-btn:hover {
			background: var(--blue-50);
			color: var(--blue-700);
		}
	}
	.phone {
		display: flex;
		align-items: center;
		gap: 10px;
		min-height: 44px;
		text-decoration: none;
		line-height: 1.2;
		border-radius: var(--pill);
		padding-right: 4px;
	}
	.phone-ic {
		display: grid;
		place-items: center;
		width: 40px;
		height: 40px;
		border-radius: 50%;
		background: var(--orange-50);
		color: var(--orange-600);
		transition: background-color 0.15s ease-out;
	}
	.phone:hover .phone-ic {
		background: #ffe4d1;
	}
	.phone-txt {
		display: grid;
	}
	.phone-num {
		font-weight: 800;
		color: var(--ink);
		font-size: 17px;
		letter-spacing: -0.01em;
		white-space: nowrap;
	}
	.phone-sub {
		font-size: 13px;
		color: var(--muted);
		white-space: nowrap;
	}
	.book {
		gap: 8px;
		padding-inline: 20px 22px;
		transition:
			background-color 0.2s ease-out,
			scale 0.15s ease-out,
			box-shadow 0.2s ease-out;
	}
	.book:not(:disabled):active {
		scale: 0.96;
	}
	.book-ic {
		flex: none;
		overflow: visible;
	}
	.book-ic path {
		fill: none;
		stroke: currentColor;
		stroke-width: 1.8;
		stroke-linecap: round;
		stroke-linejoin: round;
		stroke-dasharray: 1 1;
	}
	.burger {
		display: none;
	}
	.burger path {
		fill: none;
		stroke: currentColor;
		stroke-width: 1.9;
		stroke-linecap: round;
		stroke-linejoin: round;
	}

	/* --- изолиния --- */
	.baseline {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 1px;
		background: var(--line);
		pointer-events: none;
	}
	.prog {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 2px;
		background: var(--blue);
		transform: scaleX(0);
		transform-origin: 0 50%;
	}
	.blip {
		position: absolute;
		left: 0;
		bottom: -11px;
		overflow: visible;
		opacity: 0;
		transition:
			transform 0.42s cubic-bezier(0.2, 0, 0, 1),
			opacity 0.2s ease-out;
	}
	.blip.on {
		opacity: 1;
	}
	.blip.jump {
		transition: opacity 0.2s ease-out;
	}
	.blip .mask {
		fill: #fff;
	}
	.blip path {
		fill: none;
		stroke-width: 1.9;
		stroke-linecap: round;
		stroke-linejoin: round;
		stroke-dasharray: 1 1;
	}

	/* --- появление при загрузке (один раз) --- */
	@keyframes nav-in {
		from {
			opacity: 0;
			translate: 0 -6px;
		}
	}
	@keyframes beat-draw {
		from {
			stroke-dashoffset: 1;
		}
		to {
			stroke-dashoffset: 0;
		}
	}
	:global(.js-motion) .nav-link {
		animation: nav-in 0.5s var(--ease-out-expo) calc(320ms + var(--i) * 50ms) both;
	}
	:global(.js-motion) .actions {
		animation: nav-in 0.5s var(--ease-out-expo) 0.62s both;
	}
	/* у кнопки записи пульс пробегает при наведении */
	@media (hover: hover) and (pointer: fine) {
		:global(.js-motion) .book:hover .book-ic path,
		:global(.js-motion) .book:focus-visible .book-ic path {
			animation: beat-draw 0.6s cubic-bezier(0.45, 0, 0.2, 1) both;
		}
	}

	/* ================= Мега-меню ================= */
	.mega {
		position: absolute;
		left: 50%;
		translate: -50% 0;
		top: calc(100% + 10px);
		width: min(calc(var(--container) + var(--gutter) * 2), calc(100vw - 24px));
		background: #fff;
		border: 1px solid var(--line);
		border-radius: 28px;
		overflow: hidden;
		box-shadow: 0 40px 80px -30px rgba(15, 45, 70, 0.4);
		animation: drop 0.25s var(--ease-out-expo);
		transform-origin: 50% 0;
	}
	@keyframes drop {
		from {
			opacity: 0;
			transform: translateY(-8px) scale(0.98);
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

	/* ================= Поиск ================= */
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
		animation: drop 0.22s var(--ease-out-expo);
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

	/* ================= Мобильное меню ================= */
	.mm {
		--mm-text: #c4d6e6;
		--mm-dim: #9db7cc;
		--mm-line: rgba(255, 255, 255, 0.13);
		position: fixed;
		inset: 0;
		z-index: 70;
		display: flex;
		flex-direction: column;
		color: var(--mm-text);
		background:
			radial-gradient(120% 60% at 90% 0%, #17405f 0%, transparent 60%),
			linear-gradient(180deg, #0b2134 0%, #0e2a42 100%);
	}
	.mm-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		height: 64px;
		padding: 0 10px 0 var(--gutter);
	}
	.mm-logo {
		border-radius: 12px;
		text-decoration: none;
	}
	.mm-close {
		display: grid;
		place-items: center;
		width: 48px;
		height: 48px;
		border-radius: 50%;
		border: 1px solid var(--mm-line);
		background: rgba(255, 255, 255, 0.06);
		color: #fff;
		transition: background-color 0.15s ease-out;
	}
	.mm button,
	.mm a {
		-webkit-tap-highlight-color: transparent;
	}
	.mm-close:active {
		background: rgba(255, 255, 255, 0.14);
	}
	.mm-line {
		display: flex;
		align-items: center;
		height: 34px;
		margin-top: -6px;
	}
	.mm-line .seg {
		height: 1.5px;
		background: rgba(126, 196, 255, 0.45);
		transform-origin: 0 50%;
	}
	.mm-line .a {
		flex: 1;
	}
	.mm-line .b {
		width: 28px;
	}
	.mm-line svg {
		flex: none;
		overflow: visible;
		margin-top: -2px;
	}
	.mm-line path {
		fill: none;
		stroke: #7cc4ff;
		stroke-width: 1.6;
		stroke-linecap: round;
		stroke-linejoin: round;
		stroke-dasharray: 1 1;
	}
	.mm-body {
		flex: 1;
		overflow-y: auto;
		overscroll-behavior: contain;
		-webkit-overflow-scrolling: touch;
		padding: 6px var(--gutter) 28px;
	}
	.mm-search {
		width: 100%;
		display: flex;
		align-items: center;
		gap: 12px;
		min-height: 52px;
		padding: 0 18px;
		border-radius: var(--pill);
		border: 1px solid var(--mm-line);
		background: rgba(255, 255, 255, 0.07);
		color: var(--mm-dim);
		font-size: 16px;
		text-align: left;
	}
	.mm-nav {
		list-style: none;
		margin: 14px 0 0;
		padding: 0;
	}
	.mm-nav > li {
		border-bottom: 1px solid var(--mm-line);
	}
	.mm-big {
		width: 100%;
		display: flex;
		align-items: center;
		gap: 12px;
		min-height: 60px;
		padding: 6px 0;
		background: none;
		border: 0;
		color: #fff;
		font-size: 27px;
		font-weight: 750;
		letter-spacing: -0.025em;
		line-height: 1.15;
		text-decoration: none;
		text-align: left;
	}
	.mm-big[aria-current='page'] {
		color: #7cc4ff;
	}
	.mm-big .chev,
	.mm-big .arr {
		margin-left: auto;
		display: grid;
		place-items: center;
		color: var(--mm-dim);
		transition: rotate 0.25s cubic-bezier(0.2, 0, 0, 1);
	}
	.mm-big[aria-expanded='true'] .chev {
		rotate: 180deg;
	}
	.mm-deps {
		overflow: hidden;
		padding-bottom: 12px;
	}
	.acc {
		border-top: 1px solid var(--mm-line);
	}
	.acc-btn {
		width: 100%;
		display: flex;
		align-items: center;
		gap: 10px;
		min-height: 52px;
		background: none;
		border: 0;
		padding: 4px 0;
		font-size: 18px;
		font-weight: 700;
		color: #fff;
		text-align: left;
	}
	.acc-btn .chev {
		margin-left: auto;
		display: grid;
		color: var(--mm-dim);
		transition: rotate 0.25s cubic-bezier(0.2, 0, 0, 1);
	}
	.acc-btn[aria-expanded='true'] .chev {
		rotate: 180deg;
	}
	.cnt {
		font-size: 13px;
		font-weight: 650;
		color: var(--mm-dim);
		background: rgba(255, 255, 255, 0.08);
		border-radius: var(--pill);
		padding: 1px 8px;
	}
	.acc-list {
		list-style: none;
		margin: 0;
		padding: 0 0 8px;
		overflow: hidden;
	}
	.acc-list a,
	.mm-az {
		display: flex;
		align-items: center;
		gap: 12px;
		min-height: 46px;
		padding: 4px 2px;
		color: var(--mm-text);
		text-decoration: none;
		font-weight: 600;
		font-size: 16px;
		line-height: 1.3;
	}
	.acc-list :global(svg),
	.mm-az :global(svg) {
		flex: none;
		color: #7cc4ff;
	}
	.mm-az {
		border-top: 1px solid var(--mm-line);
		color: #fff;
		font-weight: 700;
	}
	.mm-sec {
		list-style: none;
		margin: 22px 0 0;
		padding: 0;
		display: grid;
	}
	.mm-sec a {
		display: flex;
		align-items: center;
		gap: 12px;
		min-height: 48px;
		color: var(--mm-text);
		text-decoration: none;
		font-weight: 650;
		font-size: 17px;
	}
	.mm-sec :global(svg) {
		flex: none;
		color: #7cc4ff;
	}
	.mm-sec .ext {
		display: grid;
		color: var(--mm-dim);
	}
	.mm-h {
		margin: 26px 0 10px;
		font-size: 14px;
		font-weight: 650;
		color: var(--mm-dim);
	}
	/* филиалы — горизонтальная лента, листается пальцем */
	.mm-branches {
		display: flex;
		gap: 8px;
		overflow-x: auto;
		scroll-snap-type: x mandatory;
		scroll-padding-inline: var(--gutter);
		margin-inline: calc(var(--gutter) * -1);
		padding: 2px var(--gutter) 6px;
		scrollbar-width: none;
	}
	.mm-branches::-webkit-scrollbar {
		display: none;
	}
	.chip {
		flex: none;
		scroll-snap-align: start;
		display: grid;
		gap: 2px;
		width: 220px;
		min-height: 64px;
		padding: 10px 14px;
		text-align: left;
		border-radius: 16px;
		border: 1.5px solid var(--mm-line);
		background: rgba(255, 255, 255, 0.05);
		color: #fff;
		transition:
			background-color 0.15s ease-out,
			border-color 0.15s ease-out;
	}
	.chip[aria-pressed='true'] {
		border-color: #7cc4ff;
		background: rgba(124, 196, 255, 0.14);
	}
	.chip-a {
		font-weight: 700;
		font-size: 15px;
		line-height: 1.3;
	}
	.chip-m {
		font-size: 13px;
		color: var(--mm-dim);
	}
	.mm-misc {
		margin-top: 20px;
		display: grid;
		gap: 4px;
	}
	.mm-hours {
		display: flex;
		align-items: center;
		gap: 10px;
		font-size: 15px;
		color: var(--mm-dim);
	}
	.mm-a11y {
		display: inline-flex;
		align-items: center;
		gap: 12px;
		min-height: 48px;
		background: none;
		border: 0;
		padding: 0;
		color: #fff;
		font-size: 16px;
		font-weight: 650;
		justify-self: start;
	}
	.mm-foot {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 10px;
		padding: 12px var(--gutter) calc(12px + env(safe-area-inset-bottom));
		border-top: 1px solid var(--mm-line);
		background: rgba(9, 27, 43, 0.92);
	}
	.mm-foot .btn {
		min-height: 52px;
		padding-inline: 12px;
	}
	.mm-call {
		color: #fff;
		border-color: rgba(255, 255, 255, 0.3);
		background: rgba(255, 255, 255, 0.06);
		font-size: 15px;
	}
	/* светлое кольцо фокуса на тёмной панели */
	.mm :global(:focus-visible) {
		outline: 2px solid #9fd6ff;
		outline-offset: 2px;
	}

	/* появление пунктов лесенкой и прорисовка линии — только если движение разрешено */
	@keyframes mm-in {
		from {
			opacity: 0;
			translate: 0 14px;
		}
	}
	@keyframes seg-in {
		from {
			transform: scaleX(0);
		}
	}
	:global(.js-motion) .mm-row {
		animation: mm-in 0.55s var(--ease-out-expo) calc(140ms + var(--i) * 45ms) both;
	}
	:global(.js-motion) .mm-line .a {
		animation: seg-in 0.5s cubic-bezier(0.45, 0, 0.2, 1) 0.12s both;
	}
	:global(.js-motion) .mm-line path {
		animation: beat-draw 0.45s cubic-bezier(0.3, 0, 0.2, 1) 0.6s both;
	}
	:global(.js-motion) .mm-line .b {
		animation: seg-in 0.2s linear 1.02s both;
	}
	:global(.js-motion) .mm-foot {
		animation: mm-in 0.5s var(--ease-out-expo) 0.3s both;
	}

	/* ================= Адаптив ================= */
	@media (max-width: 1240px) {
		.phone-sub {
			display: none;
		}
		.nav-link {
			padding-inline: 9px;
			font-size: 15px;
		}
		.header-in {
			gap: 16px;
		}
	}
	@media (max-width: 1080px) {
		.phone {
			display: none;
		}
	}
	@media (max-width: 900px) {
		.topbar,
		.nav,
		.book,
		.phone,
		.blip {
			display: none;
		}
		.header {
			top: 0;
		}
		.header.hide {
			translate: 0 calc(-100% - 4px);
		}
		.scrolled .header-in {
			translate: none;
		}
		.scrolled .logo {
			scale: 1;
		}
		.burger {
			display: grid;
		}
		.actions {
			gap: 8px;
		}
		.logo :global(.name) {
			font-size: 19px;
		}
	}
	@media (max-width: 360px) {
		.logo :global(.cap) {
			display: none;
		}
	}
</style>
