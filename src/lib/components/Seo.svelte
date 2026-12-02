<script>
	// Выводит <title> и блок мета-тегов All in One SEO ровно в том виде,
	// в каком он есть на текущем сайте: description, canonical, OG, Twitter, JSON-LD.
	/** @type {{ title: string, head: string }} */
	let { title, head } = $props();
</script>

<svelte:head>
	<title>{title}</title>
	{#if __NOINDEX__}
		<!-- демо-копия: закрыта от поисковиков, основной сайт — ilab-clinic.ru -->
		<meta name="robots" content="noindex, nofollow" />
	{/if}
	{@html head}
</svelte:head>
