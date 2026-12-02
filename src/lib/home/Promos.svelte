<script>
	import { u } from '#lib/url.js';
	import Icon from '#lib/components/Icon.svelte';
	import { promos, featuredPrices } from '#lib/data/site.js';
	import { reveal } from '#lib/motion.js';
</script>

<section class="section" id="promo">
	<div class="container">
		<div class="section-head">
			<div use:reveal data-stagger="head">
				<p class="tag">Акции</p>
				<h2 class="section-title">Специальные предложения</h2>
			</div>
			<a class="link-arrow" href={u('/specialnye-predlogeniya.html')}>Все акции <Icon name="arrow" size={18} /></a>
		</div>

		<ul class="promos" use:reveal data-stagger>
			{#each promos as p, i (p.title)}
				<li style="--i:{i}">
					<a class="promo {p.tone}" href={u(p.href)} target={p.href.startsWith('http') ? '_blank' : undefined} rel={p.href.startsWith('http') ? 'noopener' : undefined}>
						<span class="dept">{p.dept}</span>
						<span class="t">{p.title}</span>
						{#if p.note}<span class="note">{p.note}</span>{/if}
						<span class="bottom">
							<span class="price">{p.price}</span>
							<span class="go"><Icon name="arrow" size={18} /></span>
						</span>
					</a>
				</li>
			{/each}
		</ul>

		<div class="prices" use:reveal data-reveal style="--d:200ms">
			<p class="ph">Популярные услуги</p>
			{#each featuredPrices as f (f.title)}
				<a class="pr" href={u(f.href)}>
					<span class="pd">{f.dept}</span>
					<span class="pt">{f.title}</span>
					<span class="pp">{f.price} ₽</span>
				</a>
			{/each}
			<a class="pr all" href={u('/ceny.html')}>Все цены <Icon name="arrow" size={16} /></a>
		</div>
	</div>
</section>

<style>
	.promos {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(4, 1fr);
		gap: 16px;
	}
	.promo {
		display: flex;
		flex-direction: column;
		height: 100%;
		min-height: 250px;
		padding: 24px;
		border-radius: var(--r-xl);
		text-decoration: none;
		position: relative;
		overflow: hidden;
		transition: transform 0.25s var(--ease), box-shadow 0.25s;
	}
	.promo::after {
		content: '';
		position: absolute;
		right: -40px;
		bottom: -40px;
		width: 140px;
		height: 140px;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.5);
		transition: transform 0.4s var(--ease);
	}
	.promo:hover {
		transform: translateY(-4px);
		box-shadow: var(--shadow);
	}
	.promo:hover::after {
		transform: scale(1.25);
	}
	.blue {
		background: var(--sky);
	}
	.mint {
		background: var(--mint);
	}
	.peach {
		background: var(--peach);
	}
	.sky {
		background: #eef0fb;
	}
	.dept {
		align-self: flex-start;
		font-size: 13px;
		font-weight: 700;
		background: rgba(255, 255, 255, 0.8);
		color: var(--text);
		padding: 4px 11px;
		border-radius: var(--pill);
	}
	.t {
		font-size: 20px;
		font-weight: 750;
		color: var(--ink);
		line-height: 1.25;
		margin-top: 16px;
		letter-spacing: -0.01em;
	}
	.note {
		font-size: 14px;
		color: var(--muted);
		margin-top: 8px;
	}
	.bottom {
		margin-top: auto;
		padding-top: 20px;
		display: flex;
		align-items: center;
		justify-content: space-between;
		position: relative;
		z-index: 1;
	}
	.price {
		font-size: 26px;
		font-weight: 800;
		color: var(--ink);
		letter-spacing: -0.03em;
	}
	.go {
		width: 40px;
		height: 40px;
		border-radius: 50%;
		background: var(--ink);
		color: #fff;
		display: grid;
		place-items: center;
	}
	.prices {
		display: flex;
		align-items: stretch;
		gap: 10px;
		margin-top: 22px;
		flex-wrap: wrap;
	}
	.ph {
		align-self: center;
		font-weight: 750;
		color: var(--ink);
		margin-right: 8px;
	}
	.pr {
		display: grid;
		grid-template-columns: 1fr auto;
		column-gap: 16px;
		align-items: center;
		padding: 10px 18px;
		border: 1px solid var(--line);
		border-radius: 18px;
		text-decoration: none;
		background: #fff;
		transition: border-color 0.2s;
	}
	.pr:hover {
		border-color: var(--blue);
	}
	.pd {
		font-size: 12px;
		color: var(--muted);
		font-weight: 650;
	}
	.pt {
		grid-column: 1;
		font-weight: 650;
		color: var(--ink);
		font-size: 15px;
	}
	.pp {
		grid-row: 1 / span 2;
		grid-column: 2;
		font-weight: 800;
		color: var(--blue-700);
	}
	.all {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		font-weight: 700;
		border-style: dashed;
	}
	@media (max-width: 1100px) {
		.promos {
			grid-template-columns: repeat(2, 1fr);
		}
	}
	@media (max-width: 640px) {
		.promos {
			display: flex;
			overflow-x: auto;
			scroll-snap-type: x mandatory;
			margin-inline: calc(var(--gutter) * -1);
			padding: 0 var(--gutter) 6px;
			gap: 12px;
			scrollbar-width: none;
		}
		.promos li {
			flex: 0 0 78%;
			scroll-snap-align: start;
		}
		.promo {
			min-height: 220px;
		}
		.ph {
			width: 100%;
		}
		.pr {
			width: 100%;
		}
	}
</style>
