<script>
	import { u } from '#lib/url.js';
	import Icon from './Icon.svelte';
	import { openBooking } from '#lib/state.svelte.js';

	/** @type {{ doctor: { name: string, role: string, address: string, href: string | null, photo: string | null } }} */
	let { doctor } = $props();

	const badges = $derived.by(() => {
		const r = doctor.role.toLowerCase();
		const b = [];
		if (r.includes('к.м.н') || r.includes('кандидат мед')) b.push('к.м.н.');
		if (r.includes('д.м.н')) b.push('д.м.н.');
		if (r.includes('высшей категории') || r.includes('высшая категория')) b.push('Высшая категория');
		if (r.includes('главный врач') || r.includes('зав.') || r.includes('заведующ')) b.push('Руководитель');
		return b;
	});
	const role = $derived(
		doctor.role
			.replace(/,?\s*к\.м\.н\.?,?/gi, '')
			.replace(/^[\s,]+|[\s,]+$/g, '')
	);
	const initials = $derived(
		doctor.name
			.split(' ')
			.slice(0, 2)
			.map((w) => w[0])
			.join('')
	);
	let broken = $state(false);
</script>

<article class="doc">
	<a class="photo" href={u(doctor.href ?? '#')} tabindex="-1" aria-hidden="true">
		{#if doctor.photo && !broken}
			<img src={doctor.photo} alt="" loading="lazy" decoding="async" onerror={() => (broken = true)} />
		{:else}
			<span class="ini">{initials}</span>
		{/if}
		{#if badges.length}
			<span class="badges">
				{#each badges as b (b)}<span>{b}</span>{/each}
			</span>
		{/if}
	</a>
	<div class="body">
		<h3><a href={u(doctor.href ?? '#')}>{doctor.name}</a></h3>
		<p class="role">{role}</p>
		{#if doctor.address}
			<p class="addr"><Icon name="pin" size={15} /> {doctor.address}</p>
		{/if}
		<div class="acts">
			{#if doctor.href}
				<a class="btn btn-ghost btn-sm" href={u(doctor.href)}>Подробнее о враче</a>
			{/if}
			<button class="btn btn-primary btn-sm" onclick={() => openBooking({ name: doctor.name, href: doctor.href })}>Записаться</button>
		</div>
	</div>
</article>

<style>
	.doc {
		container-type: inline-size;
		height: 100%;
		display: flex;
		flex-direction: column;
		background: #fff;
		border: 1px solid var(--line);
		border-radius: var(--r-lg);
		overflow: hidden;
		transition: box-shadow 0.25s, transform 0.25s var(--ease);
	}
	.doc:hover {
		box-shadow: var(--shadow);
		transform: translateY(-3px);
	}
	.photo {
		position: relative;
		display: block;
		aspect-ratio: 4 / 3.6;
		background: linear-gradient(160deg, var(--blue-50), var(--blue-100));
		margin: 8px 8px 0;
		border-radius: 18px;
		overflow: hidden;
	}
	img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		object-position: center 20%;
		transition: transform 0.5s var(--ease);
	}
	.doc:hover img {
		transform: scale(1.04);
	}
	.ini {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		font-size: 40px;
		font-weight: 800;
		color: var(--blue-600);
	}
	.badges {
		position: absolute;
		left: 10px;
		bottom: 10px;
		display: flex;
		flex-wrap: wrap;
		gap: 4px;
	}
	.badges span {
		background: rgba(255, 255, 255, 0.92);
		backdrop-filter: blur(6px);
		font-size: 12px;
		font-weight: 750;
		color: var(--ink);
		padding: 3px 9px;
		border-radius: var(--pill);
	}
	.body {
		padding: 14px 16px 16px;
		display: flex;
		flex-direction: column;
		flex: 1;
	}
	h3 {
		font-size: 17px;
		line-height: 1.25;
	}
	h3 a {
		color: var(--ink);
		text-decoration: none;
	}
	h3 a:hover {
		color: var(--blue-700);
	}
	.role {
		font-size: 14px;
		color: var(--muted);
		margin-top: 4px;
		line-height: 1.4;
	}
	.role:first-letter {
		text-transform: uppercase;
	}
	.addr {
		display: flex;
		gap: 5px;
		align-items: flex-start;
		font-size: 13px;
		color: var(--muted);
		margin-top: 8px;
	}
	.addr :global(svg) {
		flex: none;
		margin-top: 2px;
		color: var(--blue);
	}
	.acts {
		margin-top: auto;
		padding-top: 14px;
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 8px;
	}
	@container (max-width: 250px) {
		.acts {
			grid-template-columns: 1fr;
		}
	}
	.acts > :only-child {
		grid-column: 1 / -1;
	}
	.acts .btn {
		padding: 0 10px;
		font-size: 14px;
		min-height: 40px;
		white-space: normal;
		line-height: 1.15;
		text-align: center;
	}
	@media (max-width: 900px), (pointer: coarse) {
		.acts .btn {
			min-height: 44px;
		}
	}
</style>
