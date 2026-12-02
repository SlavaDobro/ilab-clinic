<script>
	import '../app.css';
	import Header from '#lib/components/Header.svelte';
	import Footer from '#lib/components/Footer.svelte';
	import Overlays from '#lib/components/Overlays.svelte';
	import { restorePrefs } from '#lib/state.svelte.js';

	let { children } = $props();

	$effect(() => {
		restorePrefs();
		// скрипты загрузились — анимации появления можно не отключать (см. app.html)
		document.documentElement.classList.add('motion-ready');
	});
</script>

<Header />
<main id="content">
	{@render children()}
</main>
<Footer />
<Overlays />
