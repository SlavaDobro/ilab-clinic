<script>
	// Логотип «ИмиджЛаб» в векторе. Знак — фирменный нарцисс: шесть синих лепестков и оранжевая сердцевина,
	// а вместо стебля — удар кардиограммы (связка с линией пульса на главной).
	// Надпись — живой текст шрифтом сайта: чёткий на любом экране и читается экранным диктором.
	// Анимации (только при html.js-motion): при загрузке лепестки раскрываются и рисуется пульс;
	// при наведении на ссылку-логотип цветок поворачивается на один лепесток и пульс «бьётся» снова.

	/** @type {{ caption?: boolean, intro?: boolean, tone?: 'light' | 'dark' }} */
	let { caption = true, intro = true, tone = 'light' } = $props();

	const petals = [0, 60, 120, 180, 240, 300];
</script>

<span class="logo-mark" class:intro class:dark={tone === 'dark'}>
	<svg class="mark" viewBox="0 0 40 40" width="40" height="40" aria-hidden="true" focusable="false">
		<g class="petals">
			{#each petals as a, i (a)}
				<!-- поворот — на обёртке: transform-origin анимации лепестка не должен сдвигать центр поворота -->
				<g transform="rotate({a} 20 16.5)">
					<path class="petal" style="--i:{i}" d="M20 16.5C17.1 12.4 17.3 6.6 20 3.6c2.7 3 2.9 8.8 0 12.9Z" />
				</g>
			{/each}
		</g>
		<circle class="core" cx="20" cy="16.5" r="4.3" />
		<circle class="core-ring" cx="20" cy="16.5" r="2" />
		<path class="beat" pathLength="1" d="M2.5 35H12.5L14.8 31.2L17.4 37.6L20.6 24.6L23.6 36.4L25.8 35H37.5" />
	</svg>
	<span class="word">
		<span class="name"><span class="a">Имидж</span><span class="b">Лаб</span></span>
		{#if caption}<span class="cap">медицинский центр</span>{/if}
	</span>
</span>

<style>
	.logo-mark {
		--petal: #1f72b8;
		--petal-fill: #eaf4fc;
		--ink-a: #165f93;
		--cap-c: #5b6675;
		display: inline-flex;
		align-items: center;
		gap: 9px;
		line-height: 1;
		color: var(--ink-a);
	}
	.dark {
		--petal: #8fd0ff;
		--petal-fill: rgba(143, 208, 255, 0.12);
		--ink-a: #fff;
		--cap-c: #a9c3d9;
	}
	.mark {
		flex: none;
		width: 40px;
		height: 40px;
		overflow: visible;
	}
	.petals {
		transform-box: view-box;
		transform-origin: 20px 16.5px;
		transition: rotate 0.8s cubic-bezier(0.2, 0, 0, 1);
	}
	.petal {
		fill: var(--petal-fill);
		stroke: var(--petal);
		stroke-width: 1.5;
		stroke-linejoin: round;
	}
	.core {
		fill: var(--orange);
	}
	.core-ring {
		fill: none;
		stroke: #fff;
		stroke-width: 1.2;
	}
	.beat {
		fill: none;
		stroke: var(--orange);
		stroke-width: 1.9;
		stroke-linecap: round;
		stroke-linejoin: round;
		stroke-dasharray: 1 1;
	}
	.word {
		display: grid;
		gap: 3px;
	}
	.name {
		font-size: 21px;
		font-weight: 800;
		letter-spacing: 0.01em;
		text-transform: uppercase;
		white-space: nowrap;
	}
	.a {
		color: var(--ink-a);
	}
	.b {
		color: var(--orange);
		font-weight: 600;
	}
	.cap {
		font-size: 10.5px;
		font-weight: 650;
		letter-spacing: 0.09em;
		color: var(--cap-c);
		white-space: nowrap;
		transition:
			opacity 0.25s ease-out,
			max-height 0.3s cubic-bezier(0.2, 0, 0, 1);
		max-height: 14px;
		overflow: hidden;
	}

	/* ===== Появление при загрузке ===== */
	@keyframes petal-in {
		from {
			opacity: 0;
			scale: 0.35;
		}
	}
	@keyframes core-in {
		from {
			scale: 0;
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
	@keyframes word-in {
		from {
			opacity: 0;
			translate: -6px 0;
		}
	}
	:global(.js-motion) .intro .petal {
		transform-box: fill-box;
		transform-origin: 50% 100%;
		animation: petal-in 0.6s cubic-bezier(0.16, 1, 0.3, 1) both;
		animation-delay: calc(80ms + var(--i) * 55ms);
	}
	:global(.js-motion) .intro .core,
	:global(.js-motion) .intro .core-ring {
		transform-box: fill-box;
		transform-origin: center;
		animation: core-in 0.5s cubic-bezier(0.16, 1, 0.3, 1) 0.42s both;
	}
	:global(.js-motion) .intro .beat {
		animation: beat-draw 0.7s cubic-bezier(0.45, 0, 0.2, 1) 0.55s both;
	}
	:global(.js-motion) .intro .word {
		animation: word-in 0.6s cubic-bezier(0.16, 1, 0.3, 1) 0.25s both;
	}

	/* ===== Наведение на ссылку-логотип (только мышь) ===== */
	@media (hover: hover) and (pointer: fine) {
		:global(.js-motion a:hover) > .logo-mark .petals,
		:global(.js-motion a:focus-visible) > .logo-mark .petals {
			rotate: 60deg;
		}
		:global(.js-motion a:hover) > .logo-mark .beat,
		:global(.js-motion a:focus-visible) > .logo-mark .beat {
			animation: beat-draw 0.6s cubic-bezier(0.45, 0, 0.2, 1) both;
		}
	}
</style>
