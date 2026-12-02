<script>
	import { u } from '#lib/url.js';
	import Icon from '#lib/components/Icon.svelte';
	import DoctorCard from '#lib/components/DoctorCard.svelte';
	import { reveal } from '#lib/motion.js';

	/** @type {{ groups: { id: string, title: string, doctors: any[] }[], total: number }} */
	let { groups, total } = $props();

	let active = $state(groups.find((g) => g.id === 'poliklinika')?.id ?? groups[0].id);
	let shown = $state(8);
	const group = $derived(groups.find((g) => g.id === active) ?? groups[0]);
	const list = $derived(group.doctors.slice(0, shown));

	function pick(id) {
		active = id;
		shown = 8;
	}
</script>

<section class="section" id="doctors">
	<div class="container">
		<div class="section-head">
			<div use:reveal data-stagger="head">
				<p class="tag">Специалисты</p>
				<h2 class="section-title">Наши врачи</h2>
				<p class="section-lead">{total} специалистов: кандидаты медицинских наук, врачи высшей категории, заведующие отделениями.</p>
			</div>
			<a class="link-arrow" href={u('/specialisty-poliklinicheskogo-otdeleniya.html')}>Все специалисты <Icon name="arrow" size={18} /></a>
		</div>

		<div class="pills tabs" use:reveal data-reveal style="--d:300ms" role="tablist" aria-label="Отделения">
			{#each groups as g (g.id)}
				<button class="pill" role="tab" aria-selected={g.id === active} onclick={() => pick(g.id)}>
					{g.title} <span class="n">{g.doctors.length}</span>
				</button>
			{/each}
		</div>

		<ul class="grid" use:reveal data-stagger>
			{#each list as d, i (d.name + d.address)}
				<li style="--i:{i}"><DoctorCard doctor={d} /></li>
			{/each}
		</ul>

		{#if group.doctors.length > shown}
			<div class="more">
				<button class="btn btn-ghost" onclick={() => (shown += 8)}>
					Показать ещё {Math.min(8, group.doctors.length - shown)} из {group.doctors.length - shown}
				</button>
			</div>
		{/if}
	</div>
</section>

<style>
	.tabs {
		margin-bottom: 24px;
	}
	.n {
		opacity: 0.6;
		font-weight: 600;
		margin-left: 2px;
	}
	.grid {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(4, 1fr);
		gap: 18px;
	}
	.more {
		display: flex;
		justify-content: center;
		margin-top: 28px;
	}
	@media (max-width: 1100px) {
		.grid {
			grid-template-columns: repeat(3, 1fr);
		}
	}
	@media (max-width: 760px) {
		.tabs {
			flex-wrap: nowrap;
			overflow-x: auto;
			margin-inline: calc(var(--gutter) * -1);
			padding-inline: var(--gutter);
			scrollbar-width: none;
		}
		.tabs .pill {
			flex: none;
		}
		.grid {
			display: flex;
			overflow-x: auto;
			scroll-snap-type: x mandatory;
			margin-inline: calc(var(--gutter) * -1);
			padding: 0 var(--gutter) 8px;
			gap: 12px;
			scrollbar-width: none;
		}
		.grid li {
			flex: 0 0 72%;
			scroll-snap-align: start;
		}
		.more {
			display: none;
		}
	}
</style>
