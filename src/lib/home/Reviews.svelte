<script>
	import { u } from '#lib/url.js';
	import Icon from '#lib/components/Icon.svelte';

	/** @type {{ reviews: { date: string, name: string, text: string, rating: number }[], compact?: boolean }} */
	let { reviews, compact = false } = $props();

	let track;
	let expanded = $state({});

	function scroll(dir) {
		const card = track?.querySelector('li');
		if (!card) return;
		track.scrollBy({ left: dir * (card.offsetWidth + 16), behavior: 'smooth' });
	}
</script>

<section class="section reviews" class:compact>
	<div class="container in">
		{#if !compact}
			<div class="side">
				<p class="tag">Отзывы</p>
				<h2 class="section-title">Что говорят пациенты</h2>
				<p class="section-lead">Отзывы, которые пациенты оставили на сайте клиники.</p>
				<div class="side-acts">
					<a class="btn btn-ghost" href={u('/reviews.html')}>Все отзывы</a>
					<div class="arrows">
						<button aria-label="Предыдущий отзыв" onclick={() => scroll(-1)}><Icon name="arrow" size={18} class="flip" /></button>
						<button aria-label="Следующий отзыв" onclick={() => scroll(1)}><Icon name="arrow" size={18} /></button>
					</div>
				</div>
			</div>
		{/if}

		<ul class="track" bind:this={track}>
			{#each reviews as r, i (r.date + r.name + i)}
				<li>
					<figure class="rev">
						<div class="top">
							<span class="ava">{r.name[0]}</span>
							<div>
								<p class="name">{r.name}</p>
								<p class="date">{r.date}</p>
							</div>
							<span class="stars" aria-label="Оценка {r.rating} из 5">
								{#each Array(5) as _, k (k)}
									<span class:on={k < r.rating}>★</span>
								{/each}
							</span>
						</div>
						<blockquote class:clamp={!expanded[i]}>{r.text}</blockquote>
						{#if r.text.length > 220}
							<button class="toggle" onclick={() => (expanded[i] = !expanded[i])}>
								{expanded[i] ? 'Свернуть' : 'Читать полностью'}
							</button>
						{/if}
					</figure>
				</li>
			{/each}
		</ul>
	</div>
</section>

<style>
	.reviews {
		background: var(--bg);
		overflow: clip;
	}
	.compact {
		background: none;
		padding: 0;
	}
	.in {
		display: grid;
		grid-template-columns: 340px minmax(0, 1fr);
		gap: 48px;
		align-items: start;
	}
	.compact .in {
		grid-template-columns: 1fr;
		padding: 0;
	}
	.side-acts {
		display: flex;
		align-items: center;
		gap: 16px;
		margin-top: 28px;
	}
	.arrows {
		display: flex;
		gap: 8px;
	}
	.arrows button {
		width: 46px;
		height: 46px;
		border-radius: 50%;
		border: 1.5px solid var(--line);
		background: #fff;
		display: grid;
		place-items: center;
		transition: all 0.2s;
	}
	.arrows button:hover {
		border-color: var(--blue);
		color: var(--blue-700);
	}
	.arrows :global(.flip) {
		transform: rotate(180deg);
	}
	.track {
		list-style: none;
		margin: 0;
		padding: 4px 4px 12px;
		display: flex;
		gap: 16px;
		overflow-x: auto;
		scroll-snap-type: x mandatory;
		scrollbar-width: none;
	}
	.compact .track {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
		overflow: visible;
	}
	.track li {
		flex: 0 0 min(400px, 85%);
		scroll-snap-align: start;
	}
	.rev {
		margin: 0;
		height: 100%;
		background: #fff;
		border-radius: var(--r-lg);
		padding: 24px;
		box-shadow: var(--shadow-sm);
		display: flex;
		flex-direction: column;
	}
	.compact .rev {
		background: var(--bg);
		box-shadow: none;
	}
	.top {
		display: flex;
		align-items: center;
		gap: 12px;
		margin-bottom: 14px;
	}
	.ava {
		width: 44px;
		height: 44px;
		border-radius: 50%;
		background: var(--blue-50);
		color: var(--blue-700);
		font-weight: 800;
		display: grid;
		place-items: center;
		flex: none;
	}
	.name {
		font-weight: 750;
		color: var(--ink);
	}
	.date {
		font-size: 13px;
		color: var(--muted);
	}
	.stars {
		margin-left: auto;
		color: #d6dde4;
		letter-spacing: 1px;
		font-size: 16px;
	}
	.stars .on {
		color: #f5a623;
	}
	blockquote {
		margin: 0;
		font-size: 16px;
		line-height: 1.6;
		color: var(--text);
	}
	.clamp {
		display: -webkit-box;
		-webkit-line-clamp: 6;
		line-clamp: 6;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
	.toggle {
		align-self: flex-start;
		margin-top: 10px;
		background: none;
		border: 0;
		padding: 0;
		font-weight: 700;
		color: var(--blue-600);
	}
	@media (max-width: 1000px) {
		.in {
			grid-template-columns: 1fr;
			gap: 24px;
		}
		.track {
			margin-inline: calc(var(--gutter) * -1);
			padding-inline: var(--gutter);
		}
	}
</style>
