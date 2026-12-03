<script>
	import { u } from '#lib/url.js';
	// Нижняя панель на телефоне, окно онлайн-записи и уведомление о cookie
	import Icon from './Icon.svelte';
	import { ui, currentBranch, openBooking } from '#lib/state.svelte.js';
	import { RESULTS_URL } from '#lib/data/site.js';
	import BookingWidget from './BookingWidget.svelte';

	const branch = $derived(currentBranch());
	let cookie = $state(false);
	$effect(() => {
		try {
			cookie = localStorage.getItem('ilab-cookie') !== '1';
		} catch {}
	});

	function acceptCookie() {
		cookie = false;
		try {
			localStorage.setItem('ilab-cookie', '1');
		} catch {}
	}

	$effect(() => {
		if (ui.booking) document.body.style.overflow = 'hidden';
		return () => (document.body.style.overflow = '');
	});
</script>

<svelte:window onkeydown={(e) => e.key === 'Escape' && (ui.booking = false)} />

<!-- Нижняя панель (телефон) -->
<nav class="tabbar" aria-label="Быстрые действия">
	<button onclick={() => openBooking()} class="main"><Icon name="calendar" size={22} /><span>Запись</span></button>
	<a href="tel:{branch.phone}"><Icon name="phone" size={22} /><span>Позвонить</span></a>
	<a href={u(RESULTS_URL)} target="_blank" rel="noopener"><Icon name="tube" size={22} /><span>Анализы</span></a>
	<button onclick={() => (ui.menu = true)} aria-expanded={ui.menu} aria-controls="mobile-menu"><Icon name="menu" size={22} /><span>Меню</span></button>
</nav>

<!-- Cookie -->
{#if cookie}
	<div class="cookie" role="region" aria-label="Уведомление о cookie">
		<p>
			Мы используем cookie и Яндекс.Метрику, чтобы сайт работал удобнее.
			<a href={u('/policy.html')}>Подробнее</a>
		</p>
		<button class="btn btn-blue btn-sm" onclick={acceptCookie}>Понятно</button>
	</div>
{/if}

<!-- Онлайн-запись -->
{#if ui.booking}
	<div class="backdrop" role="presentation" onclick={() => (ui.booking = false)}></div>
	<div class="modal" role="dialog" aria-modal="true" aria-labelledby="booking-title">
		<div class="modal-head">
			<div>
				<p id="booking-title" class="modal-t">{ui.bookingFor ? 'Запись к врачу' : 'Онлайн-запись на приём'}</p>
				<p class="modal-s">Или позвоните: <a href="tel:{branch.phone}">{branch.phoneLabel}</a></p>
			</div>
			<button class="close" aria-label="Закрыть" onclick={() => (ui.booking = false)}><Icon name="x" /></button>
		</div>
		<div class="modal-body">
			{#key ui.bookingFor?.href}
				<BookingWidget doctorHref={ui.bookingFor?.href} doctorName={ui.bookingFor?.name} />
			{/key}
		</div>
	</div>
{/if}

<style>
	.tabbar {
		display: none;
	}
	@media (max-width: 900px) {
		.tabbar {
			position: fixed;
			z-index: 50;
			left: 0;
			right: 0;
			bottom: 0;
			display: grid;
			grid-template-columns: repeat(4, 1fr);
			background: rgba(255, 255, 255, 0.96);
			backdrop-filter: blur(12px);
			border-top: 1px solid var(--line);
			padding: 6px 6px calc(6px + env(safe-area-inset-bottom));
		}
		.tabbar a,
		.tabbar button {
			display: grid;
			justify-items: center;
			gap: 2px;
			padding: 6px 0;
			background: none;
			border: 0;
			border-radius: 14px;
			color: var(--muted);
			text-decoration: none;
			font-size: 12px;
			font-weight: 650;
		}
		.tabbar .main {
			color: #fff;
			background: var(--orange);
			margin: 0 4px;
		}
	}

	.cookie {
		position: fixed;
		z-index: 45;
		left: 20px;
		bottom: 20px;
		max-width: 460px;
		display: flex;
		align-items: center;
		gap: 16px;
		background: #fff;
		border: 1px solid var(--line);
		border-radius: 18px;
		padding: 14px 16px 14px 20px;
		box-shadow: var(--shadow-lg);
		font-size: 14px;
		line-height: 1.45;
		animation: up 0.3s var(--ease);
	}
	@keyframes up {
		from {
			opacity: 0;
			transform: translateY(10px);
		}
	}
	/* телефон: узкая плашка над нижней панелью, ничего не перекрывает */
	@media (max-width: 900px) {
		.cookie {
			left: 8px;
			right: 8px;
			bottom: calc(var(--tabbar-h, 64px) + 8px + env(safe-area-inset-bottom));
			max-width: none;
			gap: 10px;
			padding: 6px 6px 6px 14px;
			border-radius: 14px;
			font-size: 13px;
			line-height: 1.35;
		}
		.cookie a {
			display: inline-block;
			padding-block: 4px;
		}
		.cookie .btn {
			flex: none;
			min-height: 44px;
			padding-inline: 16px;
		}
	}

	.backdrop {
		position: fixed;
		inset: 0;
		z-index: 80;
		background: rgba(10, 25, 38, 0.5);
		backdrop-filter: blur(3px);
	}
	.modal {
		position: fixed;
		z-index: 81;
		top: 50%;
		left: 50%;
		transform: translate(-50%, -50%);
		width: min(960px, calc(100vw - 32px));
		height: min(820px, calc(100vh - 48px));
		background: #fff;
		border-radius: 24px;
		box-shadow: var(--shadow-lg);
		display: flex;
		flex-direction: column;
		overflow: hidden;
		animation: pop 0.25s var(--ease);
	}
	@keyframes pop {
		from {
			opacity: 0;
			transform: translate(-50%, -48%) scale(0.98);
		}
	}
	.modal-head {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: 18px 22px;
		border-bottom: 1px solid var(--line);
	}
	.modal-t {
		font-weight: 800;
		font-size: 20px;
		color: var(--ink);
	}
	.modal-s {
		font-size: 14px;
		color: var(--muted);
	}
	.close {
		width: 44px;
		height: 44px;
		border-radius: 50%;
		border: 0;
		background: var(--bg);
		display: grid;
		place-items: center;
	}
	iframe {
		flex: 1;
		width: 100%;
		border: 0;
		background: var(--bg);
	}
	.noembed {
		flex: 1;
		display: grid;
		place-content: center;
		justify-items: center;
		text-align: center;
		gap: 12px;
		padding: 32px;
		background: var(--bg);
	}
	.ne-t {
		font-weight: 800;
		font-size: 20px;
		color: var(--ink);
	}
	.ne-s {
		color: var(--muted);
		max-width: 440px;
		margin-bottom: 8px;
	}
	.modal-body {
		flex: 1;
		overflow: auto;
		padding: 20px 22px 24px;
	}
	.newtab {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 6px;
		padding: 10px;
		font-size: 14px;
		font-weight: 650;
		border-top: 1px solid var(--line);
	}
	@media (max-width: 640px) {
		.modal {
			inset: 0;
			transform: none;
			width: 100%;
			height: 100%;
			border-radius: 0;
			animation: none;
		}
	}
</style>
