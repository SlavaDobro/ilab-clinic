<script>
	import { u } from '#lib/url.js';
	import Icon from '#lib/components/Icon.svelte';
	import { directions, directionGroups, AZ_HREF } from '#lib/data/site.js';
	import { reveal } from '#lib/motion.js';

	let filter = $state('all');
	const list = $derived(filter === 'all' ? directions : directions.filter((d) => d.group === filter));
</script>

<section class="section" id="directions">
	<div class="container">
		<div class="section-head">
			<div use:reveal data-stagger="head">
				<p class="tag">Направления</p>
				<h2 class="section-title">Всё для здоровья — в одном центре</h2>
				<a class="link-arrow az" href={u(AZ_HREF)}>Услуги и заболевания А–Я <Icon name="arrow" size={18} /></a>
			</div>
			<div class="pills" use:reveal data-reveal style="--d:300ms" role="tablist" aria-label="Фильтр направлений">
				<button class="pill" role="tab" aria-selected={filter === 'all'} onclick={() => (filter = 'all')}>Все</button>
				{#each directionGroups as g (g.id)}
					<button class="pill" role="tab" aria-selected={filter === g.id} onclick={() => (filter = g.id)}>{g.title}</button>
				{/each}
			</div>
		</div>

		<ul class="grid" use:reveal data-stagger>
			{#each list as d, i (d.href)}
				<li style="--i:{i}">
					<a class="dir" class:warm={d.accent === 'warm'} href={u(d.href)}>
						<span class="ic"><Icon name={d.icon} size={26} stroke={1.6} /></span>
						<span class="t">{d.title}</span>
						<span class="s">{d.text}</span>
						<span class="arr" aria-hidden="true"><Icon name="arrow" size={18} /></span>
					</a>
				</li>
			{/each}
		</ul>
	</div>
</section>

<style>
	.az {
		display: inline-flex;
		margin-top: 10px;
	}
	.grid {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(4, 1fr);
		gap: 14px;
	}
	.dir {
		position: relative;
		display: flex;
		flex-direction: column;
		height: 100%;
		min-height: 168px;
		padding: 22px 22px 20px;
		border-radius: var(--r-lg);
		background: var(--bg);
		border: 1px solid transparent;
		text-decoration: none;
		transition: background 0.25s, border-color 0.25s, transform 0.25s var(--ease), box-shadow 0.25s;
	}
	.dir:hover {
		background: #fff;
		border-color: var(--blue-100);
		box-shadow: var(--shadow);
		transform: translateY(-3px);
	}
	.ic {
		width: 52px;
		height: 52px;
		border-radius: 16px;
		background: #fff;
		color: var(--blue-600);
		display: grid;
		place-items: center;
		margin-bottom: 18px;
		box-shadow: var(--shadow-sm);
		transition: background 0.25s, color 0.25s;
	}
	.dir:hover .ic {
		background: var(--blue-600);
		color: #fff;
	}
	.t {
		font-weight: 750;
		font-size: 18px;
		color: var(--ink);
		line-height: 1.25;
		padding-right: 26px;
	}
	.s {
		font-size: 14px;
		color: var(--muted);
		margin-top: 6px;
		line-height: 1.45;
	}
	.arr {
		position: absolute;
		right: 20px;
		top: 22px;
		color: var(--muted);
		opacity: 0;
		transform: translateX(-6px);
		transition: all 0.25s var(--ease);
	}
	.dir:hover .arr {
		opacity: 1;
		transform: none;
		color: var(--blue-600);
	}
	.warm {
		background: var(--peach);
	}
	.warm .ic {
		color: var(--orange-600);
	}
	.warm:hover .ic {
		background: var(--orange);
	}
	@media (max-width: 1100px) {
		.grid {
			grid-template-columns: repeat(3, 1fr);
		}
	}
	/* телефон: лента в два ряда, листается вбок; край следующей колонки подсказывает, что есть ещё */
	@media (max-width: 760px) {
		.grid {
			grid-template-columns: none;
			grid-template-rows: auto auto;
			grid-auto-flow: column;
			grid-auto-columns: 42%;
			gap: 10px;
			overflow-x: auto;
			overscroll-behavior-x: contain;
			scroll-snap-type: x mandatory;
			scroll-padding-inline: var(--gutter);
			margin-inline: calc(var(--gutter) * -1);
			padding: 2px var(--gutter) 10px;
			scrollbar-width: none;
		}
		.grid::-webkit-scrollbar {
			display: none;
		}
		.grid li {
			scroll-snap-align: start;
		}
		/* один-два пункта после фильтра — обычной сеткой, без ленты */
		.grid:has(li:only-child),
		.grid:has(li:nth-child(2):last-child) {
			grid-auto-flow: row;
			grid-template-rows: none;
			grid-template-columns: 1fr 1fr;
			overflow: visible;
			margin-inline: 0;
			padding-inline: 0;
		}
		.dir {
			min-height: 0;
			padding: 16px;
		}
		.ic {
			width: 44px;
			height: 44px;
			margin-bottom: 12px;
		}
		.t {
			font-size: 15px;
			padding-right: 0;
		}
		.s {
			display: none;
		}
		.pills {
			flex-wrap: nowrap;
			overflow-x: auto;
			margin-inline: calc(var(--gutter) * -1);
			padding-inline: var(--gutter);
			scrollbar-width: none;
		}
		.pill {
			flex: none;
		}
		.pills::-webkit-scrollbar {
			display: none;
		}
	}
</style>
