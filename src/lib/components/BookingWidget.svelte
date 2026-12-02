<script>
	import Icon from './Icon.svelte';
	import { doctorClinics, mountWidget, externalLink } from '#lib/booking.js';
	import { currentBranch } from '#lib/state.svelte.js';

	/** @type {{ doctorHref?: string | null, doctorName?: string, inline?: boolean }} */
	let { doctorHref = null, doctorName = '', inline = false } = $props();

	const clinics = $derived(doctorHref ? doctorClinics(doctorHref) : []);
	let chosen = $state(null); // id клиники
	let status = $state('idle'); // idle | loading | ready | fallback
	let box = $state();
	let visible = $state(!inline);
	let wrap = $state();

	const clinic = $derived(clinics.find((c) => c.id === chosen) || (clinics.length === 1 ? clinics[0] : null));
	const needChoice = $derived(clinics.length > 1 && !chosen);
	const path = $derived(clinic?.path || '');
	const branch = $derived(currentBranch());

	// на странице врача виджет грузится, только когда блок записи появился на экране
	$effect(() => {
		if (!inline || !wrap) return;
		const io = new IntersectionObserver((e) => {
			if (e[0].isIntersecting) {
				visible = true;
				io.disconnect();
			}
		}, { rootMargin: '200px' });
		io.observe(wrap);
		return () => io.disconnect();
	});

	$effect(() => {
		if (!visible || needChoice || !box) return;
		const p = path;
		status = 'loading';
		let alive = true;
		mountWidget(box, p).then((ok) => alive && (status = ok ? 'ready' : 'fallback'));
		return () => (alive = false);
	});
</script>

<div class="bw" class:inline bind:this={wrap}>
	{#if doctorName}
		<p class="bw-doc"><Icon name="user" size={16} /> {doctorName}</p>
	{/if}

	{#if clinics.length > 1}
		<div class="bw-step">
			<p class="bw-h"><span>1</span> Выберите клинику</p>
			<div class="bw-clinics" role="radiogroup" aria-label="Клиника">
				{#each clinics as c (c.id)}
					<button role="radio" aria-checked={chosen === c.id} class:on={chosen === c.id} onclick={() => (chosen = c.id)}>
						<Icon name="pin" size={16} /> {c.address}
					</button>
				{/each}
			</div>
		</div>
		{#if !needChoice}<p class="bw-h"><span>2</span> Выберите время</p>{/if}
	{:else if clinic}
		<p class="bw-one"><Icon name="pin" size={16} /> {clinic.address}</p>
	{/if}

	{#if !needChoice}
		<div class="bw-box" class:hidden={status === 'fallback'} bind:this={box}></div>
		{#if status === 'loading'}
			<div class="bw-state"><span class="spin" aria-hidden="true"></span> Загружаем расписание…</div>
		{:else if status === 'fallback'}
			<div class="bw-state fb">
				<p class="fb-t">Расписание откроется в новой вкладке</p>
				<p class="fb-s">
					Виджет записи Инфоклиники работает на домене ilab-clinic.ru{#if doctorName && !path}; для этого врача код виджета ещё не добавлен — откроется общая запись{/if}.
				</p>
				<div class="fb-a">
					<a class="btn btn-primary btn-sm" href={externalLink(path)} target="_blank" rel="noopener">
						Открыть запись <Icon name="external" size={16} />
					</a>
					<a class="btn btn-ghost btn-sm" href="tel:{clinic?.phone || branch.phone}">
						<Icon name="phone" size={16} /> {clinic?.phoneLabel || branch.phoneLabel}
					</a>
				</div>
			</div>
		{/if}
	{/if}
</div>

<style>
	.bw {
		display: grid;
		gap: 12px;
		min-height: 0;
	}
	.bw-doc {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		font-weight: 700;
		color: var(--ink);
	}
	.bw-h {
		display: flex;
		align-items: center;
		gap: 8px;
		font-weight: 750;
		color: var(--ink);
		font-size: 15px;
	}
	.bw-h span {
		width: 22px;
		height: 22px;
		border-radius: 50%;
		display: grid;
		place-items: center;
		background: var(--orange);
		color: #fff;
		font-size: 12px;
	}
	.bw-step {
		display: grid;
		gap: 10px;
	}
	.bw-clinics {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	.bw-clinics button {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		border: 1.5px solid var(--line);
		background: #fff;
		border-radius: var(--pill);
		padding: 9px 14px;
		font-weight: 650;
		font-size: 15px;
		color: var(--text);
	}
	.bw-clinics button:hover {
		border-color: var(--blue);
	}
	.bw-clinics button.on {
		border-color: var(--blue-600);
		background: var(--blue-50);
		color: var(--blue-700);
	}
	.bw-one {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		color: var(--muted);
		font-size: 15px;
	}
	.bw-box {
		min-height: 120px;
	}
	.bw-box.hidden {
		display: none;
	}
	.inline .bw-box {
		min-height: 200px;
	}
	.bw-state {
		display: flex;
		align-items: center;
		gap: 10px;
		color: var(--muted);
		padding: 14px 0;
	}
	.spin {
		width: 18px;
		height: 18px;
		border-radius: 50%;
		border: 2px solid var(--blue-100);
		border-top-color: var(--blue);
		animation: spin 0.8s linear infinite;
	}
	@keyframes spin {
		to {
			transform: rotate(360deg);
		}
	}
	.fb {
		display: grid;
		gap: 6px;
		background: var(--bg);
		border-radius: 18px;
		padding: 18px 20px;
	}
	.fb-t {
		font-weight: 750;
		color: var(--ink);
	}
	.fb-s {
		font-size: 14px;
	}
	.fb-a {
		display: flex;
		gap: 10px;
		flex-wrap: wrap;
		margin-top: 8px;
	}
</style>
