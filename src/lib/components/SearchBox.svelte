<script>
	import { goto } from '$app/navigation';
	import { u } from '#lib/url.js';
	import Icon from './Icon.svelte';
	import { ui } from '#lib/state.svelte.js';

	/** @type {{ size?: 'lg' | 'md', autofocus?: boolean, placeholder?: string }} */
	let { size = 'lg', autofocus = false, placeholder = 'Врач, услуга или анализ' } = $props();

	let q = $state('');
	let results = $state([]);
	let active = $state(-1);
	let open = $state(false);
	let searchFn = null;
	let input;
	const uid = Math.random().toString(36).slice(2, 8);

	async function ensure() {
		if (!searchFn) searchFn = (await import('#lib/search.js')).search;
	}

	async function update() {
		await ensure();
		results = q.trim().length >= 2 ? searchFn(q) : [];
		active = -1;
		open = true;
	}

	function go(href) {
		open = false;
		ui.search = false;
		q = '';
		if (/^https?:/.test(href)) window.open(href, '_blank', 'noopener');
		else goto(u(href));
	}

	function onkeydown(e) {
		if (e.key === 'ArrowDown') {
			e.preventDefault();
			active = Math.min(active + 1, results.length - 1);
		} else if (e.key === 'ArrowUp') {
			e.preventDefault();
			active = Math.max(active - 1, -1);
		} else if (e.key === 'Enter') {
			e.preventDefault();
			const r = results[active] ?? results[0];
			if (r) go(r.href);
		} else if (e.key === 'Escape') {
			open = false;
		}
	}

	$effect(() => {
		if (autofocus) input?.focus();
	});
</script>

<div class="search {size}" class:has-results={open && q.trim().length >= 2}>
	<form class="field" role="search" onsubmit={(e) => e.preventDefault()}>
		<span class="ico"><Icon name="search" size={size === 'lg' ? 22 : 20} /></span>
		<input
			bind:this={input}
			bind:value={q}
			oninput={update}
			onfocus={() => (ensure(), (open = true))}
			onblur={() => setTimeout(() => (open = false), 150)}
			{onkeydown}
			type="search"
			{placeholder}
			autocomplete="off"
			role="combobox"
			aria-expanded={open && results.length > 0}
			aria-controls="sr-{uid}"
			aria-label="Поиск по сайту"
		/>
		{#if size === 'lg'}
			<button class="btn btn-blue go" type="submit" onclick={() => results[0] && go(results[0].href)}>Найти</button>
		{/if}
	</form>

	{#if open && q.trim().length >= 2}
		<div class="dropdown" id="sr-{uid}" role="listbox">
			{#if results.length}
				{#each results as r, i (r.type + r.href + r.title)}
					<button
						type="button"
						class="row"
						class:active={i === active}
						role="option"
						aria-selected={i === active}
						onmousedown={(e) => (e.preventDefault(), go(r.href))}
						onmouseenter={() => (active = i)}
					>
						{#if r.photo}
							<img class="ava" src={r.photo} alt="" loading="lazy" />
						{:else}
							<span class="ava icon"><Icon name={r.icon || 'file'} size={18} /></span>
						{/if}
						<span class="txt">
							<span class="t">{r.title}</span>
							{#if r.sub}<span class="s">{r.sub}</span>{/if}
						</span>
						<span class="type">{r.type}</span>
					</button>
				{/each}
			{:else}
				<div class="empty">
					Ничего не нашли по запросу «{q}». Позвоните нам — администратор подскажет, к какому врачу записаться.
				</div>
			{/if}
		</div>
	{/if}
</div>

<style>
	.search {
		position: relative;
		width: 100%;
	}
	.field {
		display: flex;
		align-items: center;
		gap: 10px;
		background: #fff;
		border: 1.5px solid var(--line);
		border-radius: var(--pill);
		padding: 6px 6px 6px 20px;
		box-shadow: var(--shadow);
		transition: border-color 0.2s, box-shadow 0.2s;
	}
	.md .field {
		padding: 4px 16px;
		box-shadow: none;
		background: var(--bg);
		border-color: transparent;
	}
	.field:focus-within {
		border-color: var(--blue);
		box-shadow: 0 0 0 4px color-mix(in srgb, var(--blue) 15%, transparent), var(--shadow);
	}
	.ico {
		color: var(--muted);
		display: grid;
	}
	input {
		flex: 1;
		/* ширина 0 + flex: 1 — поле не распирает форму на узких экранах, а растягивается на всё свободное место */
		width: 0;
		min-width: 0;
		border: 0;
		outline: 0;
		background: transparent;
		font: inherit;
		font-size: 18px;
		color: var(--ink);
		height: 52px;
	}
	.md input {
		height: 48px;
		font-size: 17px;
	}
	input::placeholder {
		color: #8a95a3;
	}
	input::-webkit-search-cancel-button {
		display: none;
	}
	.go {
		min-height: 52px;
		padding-inline: 28px;
	}
	.dropdown {
		position: absolute;
		z-index: 40;
		left: 0;
		right: 0;
		top: calc(100% + 8px);
		background: #fff;
		border: 1px solid var(--line);
		border-radius: 20px;
		box-shadow: var(--shadow-lg);
		padding: 8px;
		max-height: min(440px, 60vh);
		overflow: auto;
	}
	.md .dropdown {
		position: static;
		box-shadow: none;
		border: 0;
		padding: 8px 0 0;
		max-height: none;
	}
	.row {
		display: flex;
		align-items: center;
		gap: 12px;
		width: 100%;
		border: 0;
		background: none;
		text-align: left;
		padding: 10px 12px;
		border-radius: 12px;
	}
	.row.active {
		background: var(--blue-50);
	}
	.ava {
		width: 40px;
		height: 40px;
		border-radius: 12px;
		object-fit: cover;
		object-position: top;
		flex: none;
	}
	.ava.icon {
		display: grid;
		place-items: center;
		background: var(--blue-50);
		color: var(--blue-600);
	}
	.txt {
		flex: 1;
		min-width: 0;
		display: grid;
	}
	.t {
		font-weight: 650;
		color: var(--ink);
		font-size: 16px;
		line-height: 1.3;
	}
	.s {
		font-size: 14px;
		color: var(--muted);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.type {
		font-size: 12px;
		font-weight: 700;
		color: var(--muted);
		background: var(--bg);
		padding: 3px 9px;
		border-radius: var(--pill);
		flex: none;
	}
	.empty {
		padding: 14px;
		color: var(--muted);
		font-size: 15px;
	}
	@media (max-width: 600px) {
		/* на телефоне кнопка остаётся — компактная, чтобы поле не стало узким */
		.go {
			min-height: 44px;
			padding-inline: 16px;
			font-size: 15px;
		}
		.type {
			display: none;
		}
		/* 16px — минимум, при котором iOS не увеличивает страницу при фокусе; подсказка помещается целиком */
		input {
			font-size: 16px;
		}
	}
</style>
