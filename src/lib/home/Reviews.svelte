<script>
	import { u } from '#lib/url.js';
	import Icon from '#lib/components/Icon.svelte';
	import { formatDate, linkDoctors, plural } from '#lib/reviews.js';
	import { reveal } from '#lib/motion.js';

	/**
	 * @typedef {{ name: string, href: string | null, photo?: string | null }} Doc
	 * @type {{ reviews: { id: string, date: string, name: string, text: string[], rating: number, doctors: Doc[] }[], count?: number, compact?: boolean, self?: string }}
	 */
	let { reviews, count = 0, compact = false, self = '' } = $props();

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
			<div class="side" use:reveal data-stagger="head">
				<p class="tag">Отзывы</p>
				<h2 class="section-title">Что говорят пациенты</h2>
				<p class="section-lead">Отзывы, которые пациенты оставили на сайте клиники. Нажмите на фамилию врача — откроется его страница.</p>
				<div class="side-acts">
					<a class="btn btn-ghost" href={u('/reviews.html')}>{count ? `Все ${count} ${plural(count, 'отзыв', 'отзыва', 'отзывов')}` : 'Все отзывы'}</a>
					<div class="arrows">
						<button aria-label="Предыдущий отзыв" onclick={() => scroll(-1)}><Icon name="arrow" size={18} class="flip" /></button>
						<button aria-label="Следующий отзыв" onclick={() => scroll(1)}><Icon name="arrow" size={18} /></button>
					</div>
				</div>
			</div>
		{/if}

		<ul class="track" bind:this={track} use:reveal data-stagger>
			{#each reviews as r, i (r.id)}
				<li style="--i:{i}">
					<figure class="rev">
						<div class="top">
							<span class="ava">{r.name[0]}</span>
							<div>
								<p class="name">{r.name}</p>
								<p class="date"><time datetime={r.date}>{formatDate(r.date)}</time></p>
							</div>
							<span class="stars" aria-label="Оценка {r.rating} из 5">
								{#each Array(5) as _, k (k)}
									<span class:on={k < r.rating}>★</span>
								{/each}
							</span>
						</div>
						<blockquote class:clamp={!expanded[i]}>
							{#each r.text as p, j (j)}
								<p>{#each linkDoctors(p, r.doctors) as s, k (k)}{#if s.d?.href}<a class="mention" href={u(s.d.href)}>{s.t}</a>{:else if s.d}<b class="mention">{s.t}</b>{:else}{s.t}{/if}{/each}</p>
							{/each}
						</blockquote>
						{#if r.text.join(' ').length > 220}
							<button class="toggle" onclick={() => (expanded[i] = !expanded[i])}>
								{expanded[i] ? 'Свернуть' : 'Читать полностью'}
							</button>
						{/if}
						{#each r.doctors.filter((d) => d.href && d.href !== self).slice(0, 1) as d (d.href)}
							<div class="foot"><a class="about" href={u(d.href)}>
								{#if d.photo}<img src={d.photo} alt="" width="30" height="30" loading="lazy" />{/if}
								<span><small>Отзыв о враче</small>{d.name.replace(/\s*\([^)]*\)/, '').split(' ').slice(0, 2).join(' ')}</span>
								<Icon name="arrow" size={16} />
							</a></div>
						{/each}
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
	/* отзывы въезжают лентой справа — по направлению прокрутки карусели */
	.track {
		--reveal-x: 40px;
		--reveal-y: 0px;
		--reveal-step: 90ms;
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
	blockquote p + p {
		margin-top: 8px;
	}
	.mention {
		font-weight: 700;
		color: var(--blue-700);
	}
	a.mention {
		text-decoration: underline;
		text-decoration-color: color-mix(in srgb, var(--blue) 40%, transparent);
		text-underline-offset: 3px;
	}
	.foot {
		margin-top: auto;
		padding-top: 16px;
	}
	.about {
		display: inline-flex;
		align-items: center;
		gap: 10px;
		padding: 4px 12px 4px 4px;
		border-radius: var(--pill);
		background: var(--bg);
		color: var(--ink);
		text-decoration: none;
		font-size: 14px;
		font-weight: 700;
		line-height: 1.2;
	}
	.compact .about {
		background: #fff;
	}
	.about img {
		width: 30px;
		height: 30px;
		border-radius: 50%;
		object-fit: cover;
		object-position: center 20%;
	}
	.about small {
		display: block;
		font-size: 11px;
		font-weight: 650;
		color: var(--muted);
	}
	.about:hover {
		color: var(--blue-700);
		background: var(--blue-50);
	}
	.about :global(svg) {
		color: var(--blue);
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
	@media (max-width: 900px), (pointer: coarse) {
		.about,
		.toggle {
			min-height: 44px;
		}
	}
</style>
