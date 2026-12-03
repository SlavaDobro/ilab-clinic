<script>
	import { u } from '#lib/url.js';
	import Icon from './Icon.svelte';
	import Logo from './Logo.svelte';
	import { ui, toggleA11y, openBooking } from '#lib/state.svelte.js';
	import { branches, directions, footerPatients, footerAbout, partnerSites, HOURS, mapLink } from '#lib/data/site.js';

	const year = new Date().getFullYear();
	const lab = branches.filter((b) => b.brand === 'ИмиджЛаб');
	const dent = branches.filter((b) => b.brand !== 'ИмиджЛаб');

	// на телефоне длинные колонки свёрнуты в раскрывающиеся списки, чтобы подвал не занимал три экрана
	let narrow = $state(false);
	let open = $state({ addr: false, deps: false, pat: false, about: false });
	$effect(() => {
		const mq = matchMedia('(max-width: 640px)');
		const sync = () => (narrow = mq.matches);
		sync();
		mq.addEventListener('change', sync);
		return () => mq.removeEventListener('change', sync);
	});
</script>

{#snippet head(key, title, cls = '')}
	{#if narrow}
		<p class="h fold-h {cls}">
			<button aria-expanded={open[key]} aria-controls="f-{key}" onclick={() => (open[key] = !open[key])}>
				{title}
				<span class="chev"><Icon name="down" size={18} /></span>
			</button>
		</p>
	{:else}
		<p class="h {cls}">{title}</p>
	{/if}
{/snippet}

<footer class="footer">
	<div class="container">
		<div class="cta">
			<div>
				<p class="cta-t">Запишитесь на приём онлайн</p>
				<p class="cta-s">Выберите врача и удобное время — без звонков и ожидания на линии</p>
			</div>
			<button class="btn btn-primary" onclick={openBooking}>Записаться <Icon name="arrow" size={18} /></button>
		</div>

		<div class="grid">
			<div class="col brand">
				<a class="logo" href={u('/')} aria-label="ИмиджЛаб — на главную"><Logo tone="dark" intro={false} /></a>
				<p class="hours"><Icon name="clock" size={18} /> {HOURS}</p>
				{@render head('addr', 'Адреса и телефоны', 'addr-h')}
				<div class="fold" id="f-addr" class:shut={narrow && !open.addr}>
				<div class="addr-group">
					<p class="g">ИмиджЛаб</p>
					{#each lab as b (b.id)}
						<div class="addr">
							<a href={u(mapLink(b.address))} target="_blank" rel="noopener">{b.address}</a>
							<a class="tel" href="tel:{b.phone}">{b.phoneLabel}</a>
						</div>
					{/each}
				</div>
				<div class="addr-group">
					<p class="g">ИмиджСтоматология</p>
					{#each dent as b (b.id)}
						<div class="addr">
							<a href={u(mapLink(b.address))} target="_blank" rel="noopener">{b.address}</a>
							<a class="tel" href="tel:{b.phone}">{b.phoneLabel}</a>
						</div>
					{/each}
				</div>
				</div>
			</div>

			<nav class="col" aria-label="Отделения">
				{@render head('deps', 'Отделения')}
				<ul class="two fold" id="f-deps" class:shut={narrow && !open.deps}>
					{#each directions as d (d.href)}
						<li><a href={u(d.href)}>{d.title}</a></li>
					{/each}
				</ul>
			</nav>

			<nav class="col" aria-label="Пациентам">
				{@render head('pat', 'Пациентам')}
				<ul class="fold" id="f-pat" class:shut={narrow && !open.pat}>
					{#each footerPatients as l (l.href)}
						<li><a href={u(l.href)}>{l.title}</a></li>
					{/each}
				</ul>
				{@render head('about', 'О клинике', 'mt')}
				<ul class="fold" id="f-about" class:shut={narrow && !open.about}>
					{#each footerAbout as l (l.href)}
						<li><a href={u(l.href)}>{l.title}</a></li>
					{/each}
				</ul>
			</nav>
		</div>

		<div class="partners">
			<span>Клиники группы</span>
			{#each partnerSites as p (p.href)}
				<a href={u(p.href)} target="_blank" rel="noopener">{p.title}</a>
			{/each}
			<a href="https://vk.com/ilab_clinic" target="_blank" rel="noopener" class="vk">ВКонтакте</a>
		</div>

		<div class="bottom">
			<p>© 2016–{year} Медицинский центр «ИмиджЛаб». Все права защищены.</p>
			<p class="warn">Имеются противопоказания. Необходима консультация специалиста.</p>
			<div class="bottom-links">
				<a href={u('/licenzii.html')}>Лицензии</a>
				<a href={u('/policy.html')}>Политика конфиденциальности</a>
				<button onclick={toggleA11y} aria-pressed={ui.a11y}>
					<Icon name="eye" size={16} /> {ui.a11y ? 'Обычная версия' : 'Версия для слабовидящих'}
				</button>
			</div>
		</div>
	</div>
</footer>

<style>
	.footer {
		background: var(--blue-900);
		color: #c9d6e2;
		padding: 0 0 32px;
		margin-top: 120px;
		font-size: 15px;
	}
	.footer a {
		color: #e6eef5;
		text-decoration: none;
	}
	.footer a:hover {
		color: #fff;
		text-decoration: underline;
	}
	.cta {
		transform: translateY(-50%);
		background: linear-gradient(120deg, var(--blue-600), var(--blue) 60%, #49a6e0);
		border-radius: var(--r-xl);
		padding: 32px 40px;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 24px;
		box-shadow: var(--shadow-lg);
		position: relative;
		overflow: hidden;
	}
	.cta::after {
		content: '';
		position: absolute;
		right: -60px;
		top: -80px;
		width: 260px;
		height: 260px;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.12);
	}
	.cta > * {
		position: relative;
		z-index: 1;
	}
	.cta-t {
		color: #fff;
		font-size: clamp(22px, 2.4vw, 30px);
		font-weight: 800;
		letter-spacing: -0.02em;
	}
	.cta-s {
		color: #e3f1fb;
		margin-top: 4px;
	}
	.grid {
		display: grid;
		grid-template-columns: 1.1fr 1.6fr 1fr;
		gap: 48px;
		margin-top: -10px;
	}
	.logo {
		display: inline-block;
		margin-bottom: 20px;
		border-radius: 12px;
	}
	.footer .logo:hover {
		text-decoration: none;
	}
	/* на компьютере заголовок «Адреса и телефоны» не нужен — адреса и так видны */
	.addr-h {
		display: none;
	}
	.hours {
		display: flex;
		align-items: center;
		gap: 8px;
		color: #fff;
		font-weight: 650;
		margin-bottom: 18px;
	}
	.addr-group {
		margin-bottom: 18px;
	}
	.g,
	.h {
		font-size: 13px;
		font-weight: 750;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: #8fb0c9;
		margin-bottom: 10px;
	}
	.mt {
		margin-top: 26px;
	}
	.addr {
		display: grid;
		margin-bottom: 8px;
		line-height: 1.4;
	}
	.tel {
		font-weight: 750;
		color: #fff !important;
	}
	ul {
		list-style: none;
		padding: 0;
		margin: 0;
		display: grid;
		gap: 9px;
	}
	ul.two {
		grid-template-columns: 1fr 1fr;
		column-gap: 24px;
	}
	.partners {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 10px;
		margin-top: 44px;
		padding-top: 24px;
		border-top: 1px solid rgba(255, 255, 255, 0.12);
	}
	.partners span {
		margin-right: 6px;
		color: #8fb0c9;
	}
	.partners a {
		border: 1px solid rgba(255, 255, 255, 0.2);
		border-radius: var(--pill);
		padding: 6px 14px;
		font-weight: 600;
		font-size: 14px;
	}
	.partners a:hover {
		background: rgba(255, 255, 255, 0.08);
		text-decoration: none;
	}
	.bottom {
		display: flex;
		flex-wrap: wrap;
		gap: 10px 24px;
		align-items: center;
		justify-content: space-between;
		margin-top: 24px;
		font-size: 14px;
		color: #8fb0c9;
	}
	.warn {
		color: #c9d6e2;
		font-weight: 650;
	}
	.bottom-links {
		display: flex;
		gap: 18px;
		align-items: center;
		flex-wrap: wrap;
	}
	.bottom-links button {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		background: none;
		border: 0;
		color: #e6eef5;
		padding: 0;
	}
	@media (max-width: 1000px) {
		.grid {
			grid-template-columns: 1fr 1fr;
		}
		.brand {
			grid-column: 1 / -1;
		}
	}
	/* на тёмном подвале — светлое кольцо фокуса */
	.footer :global(:focus-visible) {
		outline-color: #9fd6ff;
	}
	.fold.shut {
		display: none;
	}
	.fold-h {
		margin: 0;
		border-top: 1px solid rgba(255, 255, 255, 0.12);
	}
	.fold-h button {
		width: 100%;
		min-height: 52px;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		background: none;
		border: 0;
		padding: 0;
		color: #e6eef5;
		font: inherit;
		letter-spacing: inherit;
		text-transform: inherit;
		text-align: left;
	}
	.fold-h .chev {
		display: grid;
		transition: rotate 0.25s cubic-bezier(0.2, 0, 0, 1);
	}
	.fold-h button[aria-expanded='true'] .chev {
		rotate: 180deg;
	}
	@media (max-width: 640px) {
		.footer {
			margin-top: 96px;
		}
		.addr-h {
			display: block;
		}
		.hours {
			margin-bottom: 14px;
		}
		.fold {
			padding-bottom: 14px;
		}
		.mt {
			margin-top: 0;
		}
		.addr-group {
			margin-bottom: 8px;
		}
		.addr {
			margin-bottom: 4px;
		}
		.addr a,
		ul a {
			display: flex;
			align-items: center;
			min-height: 44px;
		}
		ul {
			gap: 0;
		}
		.partners {
			margin-top: 20px;
		}
		.partners a,
		.bottom-links a,
		.bottom-links button {
			min-height: 44px;
			display: inline-flex;
			align-items: center;
		}
		.cta {
			flex-direction: column;
			align-items: flex-start;
			padding: 24px;
			transform: translateY(-40px);
			margin-bottom: -16px;
		}
		.grid {
			grid-template-columns: 1fr;
			gap: 0;
		}
		.brand {
			margin-bottom: 8px;
		}
		ul.two {
			grid-template-columns: 1fr;
		}
	}
</style>
