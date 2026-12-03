<script>
	import { u } from '#lib/url.js';
	import Icon from '#lib/components/Icon.svelte';
	import { openBooking } from '#lib/state.svelte.js';
	import { RESULTS_URL } from '#lib/data/site.js';
	import { reveal } from '#lib/motion.js';

	const items = [
		{ icon: 'calendar', title: 'Записаться к врачу', text: 'Онлайн, в удобное время', action: 'booking', accent: true },
		{ icon: 'tube', title: 'Результаты анализов', text: 'Личный кабинет лаборатории', href: RESULTS_URL, ext: true },
		{ icon: 'video', title: 'Онлайн-консультация', text: 'Врач на связи из дома', href: '/online-consult.html' },
		{ icon: 'card', title: 'Оплата услуг', text: 'Картой на сайте', href: '/oplata.html' }
	];
</script>

<section class="quick" aria-label="Быстрые действия">
	<div class="container">
		<ul use:reveal data-stagger>
			{#each items as it, i (it.title)}
				<li style="--i:{i}">
					{#if it.action === 'booking'}
						<button class="tile accent" onclick={openBooking}>
							<span class="ic"><Icon name={it.icon} size={24} /></span>
							<span class="t">{it.title}</span>
							<span class="s">{it.text}</span>
							<span class="arr"><Icon name="arrow" size={18} /></span>
						</button>
					{:else}
						<a class="tile" href={u(it.href)} target={it.ext ? '_blank' : undefined} rel={it.ext ? 'noopener' : undefined}>
							<span class="ic"><Icon name={it.icon} size={24} /></span>
							<span class="t">{it.title}</span>
							<span class="s">{it.text}</span>
							<span class="arr"><Icon name={it.ext ? 'external' : 'arrow'} size={18} /></span>
						</a>
					{/if}
				</li>
			{/each}
		</ul>
	</div>
</section>

<style>
	.quick {
		margin-top: -64px;
		position: relative;
		z-index: 2;
	}
	ul {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(4, 1fr);
		gap: 16px;
	}
	.tile {
		position: relative;
		width: 100%;
		height: 100%;
		display: grid;
		grid-template-columns: auto 1fr;
		grid-template-rows: auto auto;
		column-gap: 14px;
		align-items: center;
		text-align: left;
		padding: 20px;
		background: #fff;
		border: 1px solid var(--line);
		border-radius: var(--r-lg);
		box-shadow: var(--shadow);
		text-decoration: none;
		transition: transform 0.25s var(--ease), box-shadow 0.25s var(--ease), border-color 0.25s;
	}
	.tile:hover {
		transform: translateY(-4px);
		box-shadow: var(--shadow-lg);
		border-color: var(--blue-100);
	}
	.ic {
		grid-row: 1 / span 2;
		width: 52px;
		height: 52px;
		border-radius: 16px;
		display: grid;
		place-items: center;
		background: var(--blue-50);
		color: var(--blue-600);
	}
	.t {
		font-weight: 750;
		color: var(--ink);
		font-size: 16px;
		line-height: 1.25;
		padding-right: 18px;
	}
	.s {
		grid-column: 2;
		font-size: 14px;
		color: var(--muted);
	}
	.arr {
		position: absolute;
		top: 16px;
		right: 16px;
		color: var(--muted);
		transition: transform 0.2s, color 0.2s;
	}
	.tile:hover .arr {
		transform: translateX(3px);
		color: var(--blue-600);
	}
	.accent {
		background: linear-gradient(135deg, var(--orange), #f59a5c);
		border-color: transparent;
	}
	.accent .ic {
		background: rgba(255, 255, 255, 0.22);
		color: #fff;
	}
	.accent .t,
	.accent .s,
	.accent .arr,
	.accent:hover .arr {
		color: #fff;
	}
	@media (max-width: 1100px) {
		ul {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
	@media (max-width: 560px) {
		.quick {
			margin-top: -56px;
		}
		ul {
			gap: 10px;
		}
		.tile {
			grid-template-columns: 1fr;
			grid-template-rows: auto;
			row-gap: 10px;
			padding: 16px;
		}
		.ic {
			grid-row: auto;
			width: 44px;
			height: 44px;
			border-radius: 14px;
		}
		.s {
			grid-column: 1;
			font-size: 13px;
			margin-top: -6px;
		}
		.t {
			font-size: 15px;
			hyphens: auto;
			overflow-wrap: break-word;
		}
		.arr {
			display: none;
		}
	}
</style>
