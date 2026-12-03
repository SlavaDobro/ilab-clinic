<script>
	import Seo from '#lib/components/Seo.svelte';
	import Hero from '#lib/home/Hero.svelte';
	import QuickActions from '#lib/home/QuickActions.svelte';
	import Directions from '#lib/home/Directions.svelte';
	import Scans from '#lib/home/Scans.svelte';
	import Promos from '#lib/home/Promos.svelte';
	import WhyUs from '#lib/home/WhyUs.svelte';
	import Doctors from '#lib/home/Doctors.svelte';
	import Reviews from '#lib/home/Reviews.svelte';
	import Branches from '#lib/home/Branches.svelte';
	import PulseSpine from '#lib/home/PulseSpine.svelte';

	let { data } = $props();
</script>

<Seo title={data.seo.title} head={data.seo.head} />

<!-- Концепция «Пульс»: кардиограмма первого экрана продолжается линией через всю страницу -->
<PulseSpine>
	<Hero doctorsCount={data.doctorsCount} />
	<QuickActions />
	<Directions />
	<Scans />
	<Promos />
	<WhyUs />
	<Doctors groups={data.doctorGroups} total={data.doctorsCount} />
	<Reviews reviews={data.reviews} count={data.reviewsCount} />
	<Branches />
</PulseSpine>
