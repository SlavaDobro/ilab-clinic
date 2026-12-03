<script>
	import { u } from '#lib/url.js';
	import Icon from '#lib/components/Icon.svelte';
	import { advantages } from '#lib/data/site.js';
	import { reveal } from '#lib/motion.js';
</script>

<section class="section why">
	<div class="container why-in">
		<div class="left">
			<div use:reveal data-stagger="head">
				<p class="tag">Почему «ИмиджЛаб»</p>
				<h2 class="section-title">Диагностика, лечение и&nbsp;операции&nbsp;— без переездов между клиниками</h2>
			</div>
			<ul class="adv" use:reveal data-stagger>
				{#each advantages as a, i (a.title)}
					<li style="--i:{i}">
						<span class="ic"><Icon name={a.icon} size={24} /></span>
						<div>
							<p class="t">{a.title}</p>
							<p class="s">{a.text}</p>
						</div>
					</li>
				{/each}
			</ul>
		</div>

		<!-- карточки обёрнуты: появление двигает обёртку, а hover — саму карточку -->
		<div class="panel" use:reveal data-stagger>
			<div style="--i:0">
				<div class="panel-card oms">
					<p class="pc-k">Услуги по ОМС</p>
					<p class="pc-t">ЭКО и томография по полису ОМС</p>
					<div class="pc-links">
						<a href={u('/eko-po-oms.html')}>ЭКО по ОМС <Icon name="arrow" size={16} /></a>
						<a href={u('/kompyuternaya-tomografiya-po-oms.html')}>Томография по ОМС <Icon name="arrow" size={16} /></a>
					</div>
				</div>
			</div>
			<div class="panel-row" style="--i:1">
				<a class="panel-card small" href={u('/licenzii.html')}>
					<Icon name="shield" size={26} />
					<span>Лицензии</span>
				</a>
				<a class="panel-card small" href={u('/meditsinskie-spravki.html')}>
					<Icon name="file" size={26} />
					<span>Справки и медкомиссии</span>
				</a>
			</div>
			<div style="--i:2">
				<a class="panel-card wide" href={u('/xirurgiya.html')}>
					<span class="pc-k">Хирургия одного дня</span>
					<span class="pc-t2">Операции с выпиской в тот же день или с пребыванием в стационаре</span>
					<span class="go"><Icon name="arrow" size={18} /></span>
				</a>
			</div>
		</div>
	</div>
</section>

<style>
	.why-in {
		display: grid;
		grid-template-columns: 1.1fr 1fr;
		gap: 64px;
		align-items: center;
	}
	.adv {
		list-style: none;
		margin: 36px 0 0;
		padding: 0;
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 28px 32px;
	}
	.adv li {
		display: flex;
		gap: 16px;
	}
	.ic {
		flex: none;
		width: 50px;
		height: 50px;
		border-radius: 16px;
		background: var(--blue-50);
		color: var(--blue-600);
		display: grid;
		place-items: center;
	}
	.t {
		font-weight: 750;
		color: var(--ink);
		font-size: 17px;
		line-height: 1.3;
		/* «Высококвалифицированные» не помещается в строку на 320px — переносим по слогам */
		hyphens: auto;
		overflow-wrap: break-word;
	}
	.adv li > div {
		min-width: 0;
	}
	.s {
		color: var(--muted);
		font-size: 15px;
		margin-top: 4px;
	}
	.panel {
		display: grid;
		gap: 14px;
	}
	.panel-card {
		border-radius: var(--r-xl);
		padding: 26px 28px;
		text-decoration: none;
		display: block;
		transition: transform 0.25s var(--ease), box-shadow 0.25s;
	}
	a.panel-card:hover {
		transform: translateY(-3px);
		box-shadow: var(--shadow);
	}
	.oms {
		background: linear-gradient(135deg, var(--blue-700), var(--blue) 80%);
		color: #fff;
		position: relative;
		overflow: hidden;
	}
	.oms::after {
		content: '';
		position: absolute;
		right: -50px;
		top: -50px;
		width: 200px;
		height: 200px;
		border-radius: 50%;
		border: 28px solid rgba(255, 255, 255, 0.08);
	}
	.pc-k {
		font-size: 13px;
		font-weight: 750;
		text-transform: uppercase;
		letter-spacing: 0.06em;
		opacity: 0.85;
		display: block;
	}
	.pc-t {
		font-size: 26px;
		font-weight: 800;
		letter-spacing: -0.02em;
		line-height: 1.2;
		margin: 8px 0 18px;
		max-width: 380px;
	}
	.pc-links {
		display: flex;
		gap: 10px;
		flex-wrap: wrap;
		position: relative;
		z-index: 1;
	}
	.pc-links a {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		color: var(--blue-700);
		background: #fff;
		border-radius: var(--pill);
		padding: 9px 16px;
		font-weight: 700;
		font-size: 15px;
		text-decoration: none;
	}
	.panel-row {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 14px;
	}
	.small {
		background: var(--bg);
		color: var(--ink);
		display: grid;
		gap: 14px;
		font-weight: 750;
	}
	.small :global(svg) {
		color: var(--blue-600);
	}
	.wide {
		background: var(--peach);
		color: var(--ink);
		position: relative;
		padding-right: 80px;
	}
	.wide .pc-k {
		color: var(--orange-600);
		opacity: 1;
	}
	.pc-t2 {
		display: block;
		font-weight: 650;
		font-size: 17px;
		margin-top: 6px;
	}
	.go {
		position: absolute;
		right: 24px;
		top: 50%;
		transform: translateY(-50%);
		width: 44px;
		height: 44px;
		border-radius: 50%;
		background: var(--orange);
		color: #fff;
		display: grid;
		place-items: center;
	}
	@media (max-width: 1000px) {
		.why-in {
			grid-template-columns: minmax(0, 1fr);
			gap: 40px;
		}
	}
	@media (max-width: 600px) {
		.adv {
			grid-template-columns: minmax(0, 1fr);
			gap: 18px;
			margin-top: 24px;
		}
		.pc-t {
			font-size: 22px;
		}
		.panel-card {
			padding: 22px;
		}
	}
	@media (max-width: 900px), (pointer: coarse) {
		.pc-links a {
			min-height: 44px;
		}
	}
</style>
