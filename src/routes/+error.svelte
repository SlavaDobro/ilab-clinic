<script>
	import { u, stripBase } from '#lib/url.js';
	import { page } from '$app/state';
	import Icon from '#lib/components/Icon.svelte';
	import { LEGACY } from '#lib/data/site.js';

	const legacyUrl = $derived(LEGACY + stripBase(page.url.pathname));
	const notMoved = $derived(page.status === 404 && page.url.pathname.endsWith('.html'));
</script>

<svelte:head>
	<title>{notMoved ? 'Страница переносится' : page.status === 404 ? 'Страница не найдена' : 'Ошибка'} — ИмиджЛаб</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<section class="err">
	<div class="container in">
		<p class="code">{page.status}</p>
		{#if notMoved}
			<h1>Эта страница ещё в старом дизайне</h1>
			<p>
				В прототипе собраны главная и основные разделы. Страница с этим адресом сохранится —
				пока её можно открыть на текущем сайте.
			</p>
			<div class="acts">
				<a class="btn btn-primary" href={u(legacyUrl)} target="_blank" rel="noopener">
					Открыть на ilab-clinic.ru <Icon name="external" size={18} />
				</a>
				<a class="btn btn-ghost" href={u('/')}>На главную</a>
			</div>
		{:else if page.status === 404}
			<h1>Страница не найдена</h1>
			<p>Возможно, адрес изменился. Воспользуйтесь поиском или вернитесь на главную.</p>
			<div class="acts"><a class="btn btn-primary" href={u('/')}>На главную</a></div>
		{:else}
			<h1>Что-то пошло не так</h1>
			<p>Страница не открылась из-за ошибки. Обновите её или вернитесь на главную — мы уже разбираемся.</p>
			<div class="acts"><a class="btn btn-primary" href={u('/')}>На главную</a></div>
		{/if}
	</div>
</section>

<style>
	.err {
		padding: 80px 0 40px;
		background: linear-gradient(180deg, #f1f7fc, #fff);
	}
	.in {
		max-width: 720px;
	}
	.code {
		font-size: 15px;
		font-weight: 800;
		color: var(--orange);
		letter-spacing: 0.1em;
	}
	h1 {
		font-size: clamp(30px, 4vw, 46px);
		margin: 8px 0 14px;
	}
	p {
		color: var(--muted);
		font-size: 18px;
	}
	.acts {
		display: flex;
		gap: 12px;
		margin-top: 28px;
		flex-wrap: wrap;
	}
</style>
