<script>
	import {
		ScanLine, Scan, FlaskConical, Layers, Stethoscope, HeartPulse, Venus, Mars, Ear, Droplet,
		Waves, Dumbbell, PersonWalking, FileCheck, Baby, Syringe, Brain, Bone, Ribbon, Toothbrush,
		Smile, Sparkles, Flower2, Award, ShieldCheck, Bed, Search, Phone, MapPin, Clock,
		CalendarCheck, TestTube, Video, CreditCard, Menu, X, ChevronDown, ChevronRight, ArrowRight,
		ArrowUpRight, Star, Quote, Eye, UserRound, Users, Hospital, LayoutGrid, List, SlidersHorizontal
	} from '@lucide/svelte';

	/** @type {{ name: string, size?: number, stroke?: number, class?: string }} */
	let { name, size = 22, stroke = 1.75, class: cls = '' } = $props();

	const map = {
		scan: Scan, scanline: ScanLine, flask: FlaskConical, layers: Layers, stethoscope: Stethoscope,
		heart: HeartPulse, venus: Venus, mars: Mars, ear: Ear, droplet: Droplet, waves: Waves,
		dumbbell: Dumbbell, walking: PersonWalking, file: FileCheck, baby: Baby, syringe: Syringe,
		brain: Brain, bone: Bone, ribbon: Ribbon, tooth: Toothbrush, smile: Smile, sparkles: Sparkles,
		flower: Flower2, award: Award, shield: ShieldCheck, bed: Bed, search: Search, phone: Phone,
		pin: MapPin, clock: Clock, calendar: CalendarCheck, tube: TestTube, video: Video,
		card: CreditCard, menu: Menu, x: X, down: ChevronDown, right: ChevronRight, arrow: ArrowRight,
		external: ArrowUpRight, star: Star, quote: Quote, eye: Eye, user: UserRound, users: Users,
		hospital: Hospital, grid: LayoutGrid, list: List, filter: SlidersHorizontal
	};

	const Cmp = $derived(map[name] ?? Sparkles);
</script>

<Cmp {size} strokeWidth={stroke} class={cls} aria-hidden="true" />
