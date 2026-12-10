<script lang="ts">
  // Catalogue: one assistant line understands a phrase ("детский ЛОР рядом с Горьковской, завтра")
  // and turns it into filters shown as removable chips. The filter bar (who, specialty, clinic, day, ticks), «Ещё фильтры» and the sort share the same state.
  // Each doctor is a vertical card (DocCard.svelte) with «Записаться»; time is chosen on the doctor page.
  // Free days and times are DEMO data; the clinic's backend replaces them with the Infoclinica schedule.
  import { onMount, tick } from 'svelte';
  import { fly, slide } from 'svelte/transition';
  import { cubicOut } from 'svelte/easing';
  import type { CDoc } from './data';
  import DocCard from './DocCard.svelte';

  let {
    doctors, groups, addresses, days, reviewsUrl, complaintSpecs, pageSize = 12,
  }: {
    doctors: CDoc[]; groups: { id: string; title: string }[]; addresses: { id: string; title: string }[]; days: string[]; reviewsUrl: string;
    complaintSpecs: { re: string; stem: string; nom: string }[]; pageSize?: number;
  } = $props();

  type Who = 'all' | 'adults' | 'kids';
  type Spec = { stems: string[]; label: string };
  type Parsed = { who?: Who; spec?: Spec; group?: string; address?: string; day?: string; text?: string; frags: Record<string, RegExp> };

  const norm = (s: string) => s.toLowerCase().replace(/ё/g, 'е');
  const W = '[а-яa-z]*';
  // Specialty vocabulary: words people use → stems in the doctors' roles.
  const SPECS: { re: RegExp; stems: string[]; label: string }[] = [
    { re: new RegExp(`(^|\\s)(лор${W}|отоларинг${W}|оторинолар${W})`), stems: ['оларинголог'], label: 'ЛОР-врач' },
    { re: new RegExp(`нейрохирург${W}`), stems: ['нейрохирург'], label: 'Нейрохирург' },
    { re: new RegExp(`(невролог|невропатолог)${W}`), stems: ['невролог'], label: 'Невролог' },
    { re: new RegExp(`кардиолог${W}|аритмолог${W}`), stems: ['кардиолог', 'аритмолог'], label: 'Кардиолог' },
    { re: new RegExp(`терапевт${W}`), stems: ['терапевт'], label: 'Терапевт' },
    { re: new RegExp(`педиатр${W}`), stems: ['педиатр'], label: 'Педиатр' },
    { re: new RegExp(`гинеколог${W}`), stems: ['гинеколог'], label: 'Гинеколог' },
    { re: new RegExp(`(уролог|андролог)${W}`), stems: ['уролог', 'андролог'], label: 'Уролог' },
    { re: new RegExp(`(ортодонт|брекет)${W}`), stems: ['ортодонт'], label: 'Ортодонт' },
    { re: new RegExp(`(стоматолог|зуб|зубн)${W}`), stems: ['стоматолог'], label: 'Стоматолог' },
    { re: new RegExp(`(травматолог|ортопед)${W}`), stems: ['травматолог', 'ортопед'], label: 'Травматолог-ортопед' },
    { re: new RegExp(`эндокринолог${W}`), stems: ['эндокринолог'], label: 'Эндокринолог' },
    { re: new RegExp(`(офтальмолог|окулист|глазн)${W}`), stems: ['офтальмолог'], label: 'Офтальмолог' },
    { re: new RegExp(`(дерматолог|дерматовенеролог|дерматоонколог)${W}`), stems: ['дермат'], label: 'Дерматолог' },
    { re: new RegExp(`косметолог${W}`), stems: ['косметолог'], label: 'Косметолог' },
    { re: new RegExp(`гастроэнтеролог${W}`), stems: ['гастроэнтеролог'], label: 'Гастроэнтеролог' },
    { re: new RegExp(`флеболог${W}`), stems: ['флеболог'], label: 'Флеболог' },
    { re: new RegExp(`маммолог${W}`), stems: ['маммолог'], label: 'Маммолог' },
    { re: new RegExp(`онколог${W}`), stems: ['онколог'], label: 'Онколог' },
    { re: new RegExp(`(психотерапевт|психиатр|психолог)${W}`), stems: ['психотерапевт', 'психиатр'], label: 'Психотерапевт' },
    { re: new RegExp(`ревматолог${W}`), stems: ['ревматолог'], label: 'Ревматолог' },
    { re: new RegExp(`(^|\\s)(узи|узд|ультразвук${W})`), stems: ['узи', 'узд', 'ультразвук'], label: 'Врач УЗИ' },
    { re: new RegExp(`массаж${W}`), stems: ['массаж'], label: 'Массажист' },
    { re: new RegExp(`(^|\\s)хирург${W}`), stems: ['хирург'], label: 'Хирург' },
  ];
  const WHO_KIDS = new RegExp(`(^|\\s)(дет${W}|ребен${W}|малыш${W}|сын${W}|доч${W}|подрост${W})`);
  const WHO_ADULT = new RegExp(`(^|\\s)взросл${W}`);
  const ADDR: [RegExp, string][] = [
    [new RegExp(`((рядом|возле|около)\\s+(с\\s+)?|у\\s+|на\\s+)?(горьковск${W}|пл\\.?\\s*горького|площад${W}\\s+горького|ул\\.?\\s*нов${W}|нов(ая|ой|ую)(\\s+улиц${W})?|центр${W})`), 'novaya'],
    [new RegExp(`((рядом|возле|около)\\s+(с\\s+)?|на\\s+)?казанск${W}(\\s+шосс${W})?`), 'kazanskoe'],
    [new RegExp(`((рядом|возле|около)\\s+(с\\s+)?|на\\s+)?варварск${W}`), 'varvarskaya'],
  ];
  const DAY_RE: [RegExp, number][] = [[/(^|\s)(на\s+)?сегодня/, 0], [/(^|\s)(на\s+)?послезавтра|пятниц\S*|12\s+дек\S*/, 2], [/(^|\s)(на\s+)?завтра/, 1]];
  const GROUP_RE: [RegExp, string][] = [[/(^|\s)(мрт|кт|анализ\S*|диагност\S*)/, 'diagnostika'], [/красот\S*/, 'krasota'], [/реабилит\S*|восстановл\S*|физиотерап\S*|лфк/, 'vosstanovlenie']];
  const STOP = new Set(['и', 'с', 'у', 'в', 'к', 'ко', 'на', 'для', 'мне', 'нам', 'нужен', 'нужна', 'нужно', 'врач', 'врача', 'врачи', 'доктор', 'доктора', 'хочу', 'записаться', 'запись', 'ищу', 'ищем', 'кого', 'или', 'пожалуйста', 'прием', 'приём', 'рядом', 'возле', 'около', 'время', 'свободное', 'есть', 'по', 'который', 'которая', 'что', 'кто']);

  function parse(raw: string): Parsed {
    let t = ' ' + norm(raw).replace(/[,.!?;:]+/g, ' ').replace(/\s+/g, ' ') + ' ';
    const out: Parsed = { frags: {} };
    const take = (re: RegExp, key: string) => { const m = t.match(re); if (!m) return null; out.frags[key] = new RegExp(m[0].trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'); t = t.replace(m[0], ' '); return m; };
    for (const [re, i] of DAY_RE) if (take(re, 'day')) { out.day = days[i]; break; }
    for (const [re, id] of ADDR) if (take(re, 'address')) { out.address = id; break; }
    if (take(WHO_KIDS, 'who')) out.who = 'kids';
    else if (take(WHO_ADULT, 'who')) out.who = 'adults';
    for (const s of SPECS) if (take(s.re, 'spec')) { out.spec = { stems: s.stems, label: s.label }; break; }
    if (!out.spec) {
      // A complaint instead of a specialty: "болит колено" → травматолог-ортопед (same rules as the assistant on the home page).
      const c = complaintSpecs.find((s) => new RegExp(s.re).test(t));
      if (c && c.stem !== 'педиатр') {
        out.spec = { stems: [c.stem], label: c.nom };
        const words = t.split(' ').filter((w) => w && (new RegExp(c.re).test(w) || /бол|ноет|беспоко/.test(w)));
        out.frags.spec = new RegExp(words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') || '$^', 'gi');
        for (const w of words) t = t.replace(' ' + w + ' ', ' ');
      } else if (c && c.stem === 'педиатр' && !out.who) { out.who = 'kids'; }
    }
    if (!out.spec) for (const [re, id] of GROUP_RE) if (take(re, 'group')) { out.group = id; break; }
    const rest = t.split(' ').filter((w) => w.length >= 3 && !STOP.has(w));
    if (rest.length) out.text = rest.join(' ');
    return out;
  }

  // ---------- state ----------
  type Part = 'morning' | 'day' | 'evening';
  type PriceF = 'free' | '2000' | '3000';
  type Manual = { who?: Who; group?: string; address?: string; day?: string; spec?: string; gender?: 'f' | 'm'; part?: Part; exp?: number; price?: PriceF; rated?: boolean; degree?: boolean };
  type Sort = 'soon' | 'rating' | 'exp' | 'price';

  let phrase = $state('');
  let manual = $state<Manual>({});
  let sort = $state<Sort>('soon');
  let shown = $state(pageSize);
  let reduce = $state(false);
  let specQ = $state('');
  // One open list at a time (specialty, clinic, day or sort); «Ещё фильтры» unfold inside the card.
  type Pop = 'spec' | 'address' | 'day' | 'sort';
  let pop = $state<Pop | null>(null);
  let popFrom: HTMLElement | null = null;
  let more = $state(false);
  let parsed = $derived(parse(phrase));

  let who = $derived<Who>(manual.who ?? parsed.who ?? 'all');
  let group = $derived(manual.group ?? parsed.group ?? '');
  let address = $derived(manual.address ?? parsed.address ?? '');
  let day = $derived(manual.day ?? parsed.day ?? '');
  const specByLabel = (l: string): Spec | undefined => { const s = SPECS.find((x) => x.label === l); return s ? { stems: s.stems, label: s.label } : undefined; };
  let spec = $derived<Spec | undefined>(manual.spec !== undefined ? (manual.spec ? specByLabel(manual.spec) : undefined) : parsed.spec);

  type F = { who: Who; group: string; address: string; day: string; spec?: Spec; text?: string; gender?: 'f' | 'm'; part?: Part; exp?: number; price?: PriceF; rated?: boolean; degree?: boolean };
  const partOf = (t: string): Part => { const h = Number(t.slice(0, 2)); return h < 12 ? 'morning' : h < 17 ? 'day' : 'evening'; };
  const years = (d: CDoc) => (d.since ? 2026 - d.since : 0);
  function apply(f: F, list = doctors) {
    const words = f.text ? f.text.split(' ') : [];
    return list.filter((d) => {
      if (f.who === 'kids' && !d.kids) return false;
      if (f.who === 'adults' && d.kids && !d.groups.some((g) => g !== 'detyam')) return false;
      if (f.group && !d.groups.includes(f.group)) return false;
      if (f.address && !d.addresses.includes(f.address)) return false;
      if (f.day && d.day !== f.day) return false;
      if (f.gender && d.gender !== f.gender) return false;
      if (f.part && !d.times.some((t) => partOf(t) === f.part)) return false;
      if (f.exp && years(d) < f.exp) return false;
      if (f.price === 'free' && d.price !== 0) return false;
      if ((f.price === '2000' || f.price === '3000') && (d.price == null || d.price > Number(f.price))) return false;
      if (f.rated && !(d.rating && d.rating.avg >= 4.5)) return false;
      if (f.degree && !d.degree) return false;
      const role = norm(d.role);
      if (f.spec && !f.spec.stems.some((s) => role.includes(s))) return false;
      if (words.length) { const hay = norm(d.name + ' ' + d.role); if (!words.every((w) => hay.includes(w.length > 4 ? w.slice(0, -1) : w))) return false; }
      return true;
    });
  }
  let current = $derived<F>({ who, group, address, day, spec, text: parsed.text, gender: manual.gender, part: manual.part, exp: manual.exp, price: manual.price, rated: manual.rated, degree: manual.degree });
  // «Ближайшее время» first; doctors with a photo go ahead of those without.
  const when = (d: CDoc) => days.indexOf(d.day) * 10000 + Number((d.times[0] ?? '23:59').replace(':', '')) + (d.photo ? 0 : 5000);
  const SORTS: Record<Sort, { label: string; fn: (a: CDoc, b: CDoc) => number }> = {
    soon: { label: 'Ближайшее время', fn: (a, b) => when(a) - when(b) },
    rating: { label: 'Высокий рейтинг', fn: (a, b) => (b.rating?.avg ?? 0) - (a.rating?.avg ?? 0) || (b.rating?.count ?? 0) - (a.rating?.count ?? 0) || when(a) - when(b) },
    exp: { label: 'Больше опыта', fn: (a, b) => years(b) - years(a) || when(a) - when(b) },
    price: { label: 'Дешевле приём', fn: (a, b) => (a.price ?? 1e9) - (b.price ?? 1e9) || when(a) - when(b) },
  };
  let filtered = $derived(apply(current).toSorted(SORTS[sort].fn));
  let visible = $derived(filtered.slice(0, shown));

  // Specialty rail: counts follow every other filter, so the rail always says how many doctors a tap will show.
  let railBase = $derived(apply({ ...current, spec: undefined }));
  let rail = $derived(SPECS.map((s) => ({ label: s.label, n: railBase.filter((d) => s.stems.some((x) => norm(d.role).includes(x))).length })).filter((s) => s.n > 0 || s.label === spec?.label).sort((a, b) => b.n - a.n));
  // The specialty picker lists them alphabetically, so the eye can find one; the counts still follow the other filters.
  let specList = $derived(rail.filter((s) => norm(s.label).includes(norm(specQ.trim()))).toSorted((a, b) => a.label.localeCompare(b.label, 'ru')));
  // «Не знаете, к кому?» sits in the grid after the second row and wakes Labi in the corner.
  const TILE_AT = 7;
  function askLabi() {
    const btn = document.querySelector<HTMLButtonElement>('.c-labi__btn');
    if (btn && btn.getAttribute('aria-expanded') !== 'true') btn.click();
  }
  async function togglePop(k: Pop, from: HTMLElement) {
    if (pop === k) { closePop(); return; }
    pop = k; popFrom = from; specQ = '';
    await tick();
    const box = from.parentElement;
    // With a mouse the specialty search gets the focus; on a phone the keyboard stays closed until asked for.
    const sel = (k === 'spec' && matchMedia('(hover: hover)').matches ? '.dk-pop__q, ' : '') + '.dk-opt[aria-pressed="true"], .dk-opt:not(:disabled)';
    box?.querySelector<HTMLElement>(sel)?.focus({ preventScroll: true });
  }
  function closePop(focus = false) { pop = null; specQ = ''; if (focus) popFrom?.focus(); }
  function choose(fn: () => void) { fn(); closePop(true); }

  // Clinic and day lists say how many doctors each choice leaves, like the specialty list.
  type Opt = { v: string; l: string; on: boolean; n?: number };
  let addrOpts = $derived<Opt[]>(pop !== 'address' ? [] : [{ v: '', l: 'Любая клиника', on: !address, n: apply({ ...current, address: '' }).length }, ...addresses.map((a) => ({ v: a.id, l: a.title, on: address === a.id, n: apply({ ...current, address: a.id }).length }))]);
  let dayOpts = $derived<Opt[]>(pop !== 'day' ? [] : [{ v: '', l: 'Любой день', on: !day, n: apply({ ...current, day: '' }).length }, ...days.map((d) => ({ v: d, l: d, on: day === d, n: apply({ ...current, day: d }).length }))]);

  const addrTitle = (id: string) => addresses.find((a) => a.id === id)?.title ?? id;
  const groupTitle = (id: string) => groups.find((g) => g.id === id)?.title ?? id;
  const PART: Record<Part, string> = { morning: 'Утром', day: 'Днём', evening: 'Вечером' };
  const PRICE: Record<PriceF, string> = { free: 'Бесплатная консультация', '2000': 'Приём до 2 000 ₽', '3000': 'Приём до 3 000 ₽' };
  type Key = 'who' | 'group' | 'address' | 'day' | 'spec' | 'text' | 'gender' | 'part' | 'exp' | 'price' | 'rated' | 'degree';
  type Chip = { key: Key; label: string; from: 'parsed' | 'manual' };
  let chips = $derived.by(() => {
    const c: Chip[] = [];
    const src = (k: keyof Manual) => (manual[k] !== undefined ? 'manual' : 'parsed') as Chip['from'];
    if (spec) c.push({ key: 'spec', label: spec.label, from: src('spec') });
    if (who !== 'all') c.push({ key: 'who', label: who === 'kids' ? 'Детям' : 'Взрослым', from: src('who') });
    if (group) c.push({ key: 'group', label: groupTitle(group), from: src('group') });
    if (address) c.push({ key: 'address', label: addrTitle(address), from: src('address') });
    if (day) c.push({ key: 'day', label: day, from: src('day') });
    if (manual.part) c.push({ key: 'part', label: PART[manual.part], from: 'manual' });
    if (manual.gender) c.push({ key: 'gender', label: manual.gender === 'f' ? 'Врач-женщина' : 'Врач-мужчина', from: 'manual' });
    if (manual.exp) c.push({ key: 'exp', label: `Опыт от ${manual.exp} лет`, from: 'manual' });
    if (manual.price) c.push({ key: 'price', label: PRICE[manual.price], from: 'manual' });
    if (manual.rated) c.push({ key: 'rated', label: 'Рейтинг 4,5+', from: 'manual' });
    if (manual.degree) c.push({ key: 'degree', label: 'Кандидат или доктор наук', from: 'manual' });
    if (parsed.text) c.push({ key: 'text', label: `«${parsed.text}» в имени или специальности`, from: 'parsed' });
    return c;
  });
  // Filters that live behind «Ещё фильтры» (the rest have their own field on the bar).
  let moreCount = $derived([manual.part, group, manual.gender, manual.exp, manual.price && manual.price !== 'free' ? manual.price : ''].filter(Boolean).length);

  // If nothing is found, the assistant suggests which condition (or pair of conditions) to drop.
  function without(f: F, ch: Chip): F {
    const g = { ...f };
    if (ch.key === 'who') g.who = 'all';
    else if (ch.key === 'group' || ch.key === 'address' || ch.key === 'day') g[ch.key] = '';
    else (g as Record<string, unknown>)[ch.key] = undefined;
    return g;
  }
  let relax = $derived.by(() => {
    if (filtered.length) return [];
    const one = chips.map((ch) => ({ drop: [ch], n: apply(without(current, ch)).length })).filter((r) => r.n > 0);
    if (one.length) return one.sort((a, b) => b.n - a.n).slice(0, 3);
    const two: { drop: Chip[]; n: number }[] = [];
    for (let i = 0; i < chips.length; i++) for (let j = i + 1; j < chips.length; j++) {
      const n = apply(without(without(current, chips[i]), chips[j])).length;
      if (n > 0) two.push({ drop: [chips[i], chips[j]], n });
    }
    return two.sort((a, b) => b.n - a.n).slice(0, 3);
  });
  function dropAll(list: Chip[]) { for (const ch of list) removeChip(chips.find((c) => c.key === ch.key) ?? ch); }

  const MANUAL_ONLY: Key[] = ['gender', 'part', 'exp', 'price', 'rated', 'degree'];
  function removeChip(ch: Chip) {
    shown = pageSize;
    if (MANUAL_ONLY.includes(ch.key)) { const m = { ...manual }; delete m[ch.key as keyof Manual]; manual = m; return; }
    if (ch.from === 'manual' && ch.key !== 'text') {
      // A manual filter: clear it, and make sure the phrase does not bring it back.
      manual = { ...manual, [ch.key]: ch.key === 'who' ? 'all' : '' };
      return;
    }
    if (ch.key === 'text') { phrase = parsed.text!.split(' ').reduce((p, w) => p.replace(new RegExp(w, 'i'), ''), norm(phrase)).replace(/\s+/g, ' ').trim(); prevParsed = parse(phrase); return; }
    const re = parsed.frags[ch.key];
    if (re) {
      // Keep the patient's own spelling where possible; fall back to the normalised text (ё → е).
      const g = new RegExp(re.source, 'gi');
      const src = g.test(phrase) ? phrase : norm(phrase);
      phrase = src.replace(new RegExp(re.source, 'gi'), ' ').replace(/\s*,\s*,/g, ',').replace(/\s+/g, ' ').replace(/^[,\s]+|[,\s]+$/g, '');
    }
    const m = { ...manual }; delete m[ch.key as keyof Manual]; manual = m;
    prevParsed = parse(phrase);
  }
  let prevParsed: Parsed = { frags: {} };
  function onPhrase() {
    // The newest words win over a manual choice of the same filter.
    const next = parse(phrase);
    const m = { ...manual };
    for (const k of ['who', 'group', 'address', 'day'] as const) if (next[k] && next[k] !== prevParsed[k]) delete m[k];
    if (next.spec && next.spec.label !== prevParsed.spec?.label) delete m.spec;
    prevParsed = next;
    manual = m;
    shown = pageSize;
  }
  function setManual<K extends keyof Manual>(k: K, v: Manual[K]) { manual = { ...manual, [k]: v }; shown = pageSize; }
  function toggle<K extends 'gender' | 'part' | 'exp' | 'price' | 'rated' | 'degree'>(k: K, v: Manual[K]) {
    const m = { ...manual };
    if (m[k] === v) delete m[k]; else m[k] = v;
    manual = m; shown = pageSize;
  }
  function resetFilters() { const m = { ...manual }; for (const k of ['part', 'gender', 'exp', 'price'] as const) delete m[k]; m.group = parsed.group ? '' : undefined; manual = m; shown = pageSize; }
  function resetAll() { phrase = ''; manual = {}; shown = pageSize; prevParsed = { frags: {} }; }

  const plural = (n: number, one: string, few: string, many: string) => { const m10 = n % 10, m100 = n % 100; return m10 === 1 && m100 !== 11 ? one : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? few : many; };
  const slot = (d: CDoc, t: string) => `${d.href}?day=${encodeURIComponent(d.day)}&time=${encodeURIComponent(t)}#booking`;
  let summary = $derived(
    filtered.length === 0 ? 'Таких врачей нет.'
      : `${filtered.length} ${plural(filtered.length, 'врач', 'врача', 'врачей')}${chips.length ? '' : ' в клинике'}`
  );


  onMount(() => {
    reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const p = new URLSearchParams(location.search);
    const q = p.get('q');
    if (q) { phrase = q; prevParsed = parse(q); }
    if (p.get('kids') === '1') manual = { ...manual, who: 'kids' };
    if (p.get('group')) manual = { ...manual, group: p.get('group')! };
    const away = (e: PointerEvent) => { if (pop && !popFrom?.parentElement?.contains(e.target as Node)) closePop(); };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  });
</script>

{#snippet seg(p: string, id: string, title: string, items: [string, string][], isOn: (v: string) => boolean, pick: (v: string) => void)}
  <div class="dk-group">
    <span class="dk-label" id={`${p}-${id}`}>{title}</span>
    <div class="dk-pills" role="group" aria-labelledby={`${p}-${id}`}>
      {#each items as [v, l]}<button type="button" aria-pressed={isOn(v)} onclick={() => pick(v)}>{l}</button>{/each}
    </div>
  </div>
{/snippet}

{#snippet pickField(k: Pop, label: string, value: string, set: boolean, opts: Opt[], pickIt: (v: string) => void, end: boolean)}
  <div class="dk-pick">
    <button type="button" class="dk-fld" class:is-set={set} aria-expanded={pop === k} aria-controls={`dk-pop-${k}`} onclick={(e) => togglePop(k, e.currentTarget)}>
      <span class="dk-fld__l">{label}</span>
      <span class="dk-fld__v">{value}</span>
      {@render chev()}
    </button>
    {#if pop === k}
      <div class="dk-pop" class:dk-pop--end={end} id={`dk-pop-${k}`} role="dialog" aria-label={label} in:fly={{ y: -6, duration: reduce ? 0 : 180, easing: cubicOut }}>
        <ul class="dk-pop__list">
          {#each opts as o (o.v)}
            <li><button type="button" class="dk-opt" aria-pressed={o.on} disabled={o.n === 0 && !o.on} onclick={() => choose(() => pickIt(o.v))}><span>{o.l}</span>{#if o.n !== undefined}<span class="dk-opt__n">{o.n}</span>{/if}</button></li>
          {/each}
        </ul>
      </div>
    {/if}
  </div>
{/snippet}

{#snippet chev()}<svg class="dk-fld__chev" viewBox="0 0 24 24" aria-hidden="true"><path d="m7 10 5 5 5-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /></svg>{/snippet}

<svelte:window onkeydown={(e) => { if (e.key !== 'Escape') return; if (pop) { e.stopImmediatePropagation(); closePop(true); } else if (more) { e.stopImmediatePropagation(); more = false; } }} />

<div class="dk">
  <div class="dk-ask">
    <!-- A plain search: a name or a specialty. It still understands «детский ЛОР завтра» and turns it into filters below. -->
    <div class="dk-field">
      <svg class="dk-field__icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" stroke-width="2" /><path d="m16 16 4 4" stroke="currentColor" stroke-width="2" stroke-linecap="round" /></svg>
      <label class="c-sr" for="dk-phrase">Имя врача или специальность</label>
      <input id="dk-phrase" type="search" bind:value={phrase} oninput={onPhrase} onkeydown={(e) => e.key === 'Enter' && e.preventDefault()} placeholder="Имя врача или специальность" autocomplete="off" enterkeyhint="search" />
      {#if phrase}<button type="button" class="dk-clear" onclick={() => { phrase = ''; onPhrase(); }} aria-label="Очистить поиск"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round" /></svg></button>{/if}
    </div>
    <!-- The filter bar: who, then three fields that read like a sentence — specialty, clinic, day. Every list opens right under its field. -->
    <div class="dk-bar" aria-label="Фильтры" role="group">
      <div class="dk-who" role="radiogroup" aria-label="Кому" style={`--i: ${['all', 'adults', 'kids'].indexOf(who)}`}>
        <span class="dk-who__thumb" aria-hidden="true"></span>
        {#each [['all', 'Все врачи'], ['adults', 'Взрослым'], ['kids', 'Детям']] as [v, l]}
          <label class="dk-who__opt"><input type="radio" name="dk-who" value={v} checked={who === v} onchange={() => setManual('who', v as Who)} /><span>{l}</span></label>
        {/each}
      </div>

      <div class="dk-fields">
        <div class="dk-pick dk-pick--spec">
          <button type="button" class="dk-fld" class:is-set={!!spec} aria-expanded={pop === 'spec'} aria-controls="dk-pop-spec" onclick={(e) => togglePop('spec', e.currentTarget)}>
            <span class="dk-fld__l">Специальность</span>
            <span class="dk-fld__v">{spec?.label ?? 'Любая'}</span>
            {@render chev()}
          </button>
          {#if pop === 'spec'}
            <div class="dk-pop dk-pop--wide" id="dk-pop-spec" role="dialog" aria-label="Выбор специальности" in:fly={{ y: -6, duration: reduce ? 0 : 180, easing: cubicOut }}>
              <input class="dk-pop__q" type="search" bind:value={specQ} placeholder="Найти специальность" aria-label="Найти специальность" autocomplete="off" />
              <ul class="dk-pop__grid">
                <li class="dk-pop__any"><button type="button" class="dk-opt" aria-pressed={!spec} onclick={() => choose(() => setManual('spec', ''))}><span>Любая специальность</span><span class="dk-opt__n">{railBase.length}</span></button></li>
                {#each specList as s (s.label)}
                  <li><button type="button" class="dk-opt" aria-pressed={spec?.label === s.label} onclick={() => choose(() => setManual('spec', s.label))}><span>{s.label}</span><span class="dk-opt__n">{s.n}</span></button></li>
                {:else}
                  <li class="dk-pop__none">Такой специальности нет. Опишите жалобу Лаби в углу экрана, она подскажет врача.</li>
                {/each}
              </ul>
            </div>
          {/if}
        </div>

        {@render pickField('address', 'Клиника', address ? addrTitle(address) : 'Любая', !!address, addrOpts, (v) => setManual('address', v), false)}
        {@render pickField('day', 'Дата приёма', day || 'Любая', !!day, dayOpts, (v) => setManual('day', v), true)}

        <button type="button" class="dk-fld dk-fld--more" class:is-set={moreCount > 0} aria-expanded={more} aria-controls="dk-more" onclick={() => { more = !more; pop = null; }}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h4M12 17h8" stroke="currentColor" stroke-width="2" stroke-linecap="round" /><circle cx="16" cy="7" r="2.2" fill="none" stroke="currentColor" stroke-width="2" /><circle cx="10" cy="17" r="2.2" fill="none" stroke="currentColor" stroke-width="2" /></svg>
          <span>Ещё фильтры</span>{#if moreCount}<span class="dk-count">{moreCount}</span>{/if}
          {@render chev()}
        </button>
      </div>

      <!-- «Ещё фильтры» open right here, inside the card, under the bar: no window on the side. -->
      {#if more}
        <div class="dk-xtra" id="dk-more" role="group" aria-label="Ещё фильтры" transition:slide={{ duration: reduce ? 0 : 280, easing: cubicOut }}>
          <div class="dk-xtra__grid">
            {@render seg('m', 'part', 'Удобное время', [['morning', 'Утром'], ['day', 'Днём'], ['evening', 'Вечером']], (v) => manual.part === v, (v) => toggle('part', v as Part))}
            {@render seg('m', 'gender', 'Врач', [['f', 'Женщина'], ['m', 'Мужчина']], (v) => manual.gender === v, (v) => toggle('gender', v as 'f' | 'm'))}
            {@render seg('m', 'exp', 'Опыт', [['5', 'от 5 лет'], ['10', 'от 10 лет'], ['20', 'от 20 лет']], (v) => manual.exp === Number(v), (v) => toggle('exp', Number(v)))}
            {@render seg('m', 'price', 'Первичный приём', [['free', 'Бесплатно'], ['2000', 'до 2 000 ₽'], ['3000', 'до 3 000 ₽']], (v) => manual.price === v, (v) => toggle('price', v as PriceF))}
            <div class="dk-xtra__wide">
              {@render seg('m', 'group', 'Направление', groups.map((g) => [g.id, g.title] as [string, string]), (v) => group === v, (v) => setManual('group', group === v ? '' : v))}
            </div>
          </div>
          <div class="dk-xtra__foot">
            {#if moreCount}<button type="button" class="dk-reset" onclick={resetFilters}>Сбросить эти фильтры</button>{/if}
            <button type="button" class="c-btn c-btn--primary dk-xtra__done" onclick={() => (more = false)}>{filtered.length ? `Показать ${filtered.length} ${plural(filtered.length, 'врача', 'врачей', 'врачей')}` : 'Никого не нашлось, свернуть'}</button>
          </div>
        </div>
      {/if}

      <div class="dk-foot">
        <div class="dk-ticks">
          <label class="dk-tick"><input type="checkbox" checked={manual.price === 'free'} onchange={() => toggle('price', 'free')} /><span>Бесплатная консультация</span></label>
          <label class="dk-tick"><input type="checkbox" checked={!!manual.rated} onchange={() => toggle('rated', true)} /><span>Рейтинг 4,5 и выше</span></label>
          <label class="dk-tick"><input type="checkbox" checked={!!manual.degree} onchange={() => toggle('degree', true)} /><span>Кандидат или доктор наук</span></label>
        </div>
        <div class="dk-foot__end">
          {#if chips.length}<button type="button" class="dk-reset" onclick={resetAll}>Сбросить всё</button>{/if}
          <div class="dk-pick dk-pick--sort">
            <button type="button" class="dk-sortbtn" aria-expanded={pop === 'sort'} aria-controls="dk-pop-sort" onclick={(e) => togglePop('sort', e.currentTarget)}>
              <span>Сначала <b>{SORTS[sort].label.toLowerCase()}</b></span>{@render chev()}
            </button>
            {#if pop === 'sort'}
              <div class="dk-pop dk-pop--end" id="dk-pop-sort" role="dialog" aria-label="Порядок врачей" in:fly={{ y: -6, duration: reduce ? 0 : 180, easing: cubicOut }}>
                <ul class="dk-pop__list">
                  {#each Object.entries(SORTS) as [k, s] (k)}
                    <li><button type="button" class="dk-opt" aria-pressed={sort === k} onclick={() => choose(() => { sort = k as Sort; shown = pageSize; })}><span>{s.label}</span></button></li>
                  {/each}
                </ul>
              </div>
            {/if}
          </div>
        </div>
      </div>
    </div>
  </div>

  <div class="dk-results">
    <!-- The count is for screen readers only; on screen the grid itself shows the result. -->
    <p class="c-sr" role="status" aria-live="polite">{summary}</p>

    {#if filtered.length === 0}
      <div class="dk-empty">
        {#if relax.length}
          <p>Вот что найдётся, если убрать часть условий:</p>
          <ul>{#each relax as r}<li><button type="button" class="c-btn c-btn--soft" onclick={() => dropAll(r.drop)}>Убрать {r.drop.map((c) => `«${c.label}»`).join(' и ')}: {r.n} {plural(r.n, 'врач', 'врача', 'врачей')}</button></li>{/each}</ul>
        {/if}
        <p>Или позвоните: администратор подберёт врача. <a href="tel:+78314205555">+7 (831) 420-55-55</a></p>
      </div>
    {:else}
      <ul class="dk-grid">
        {#each visible as d, i (d.id)}
          {#if i === Math.min(TILE_AT, visible.length - 1) && !spec}
            <li class="dk-card dk-tile">
              <p class="dk-tile__t">Не знаете, к какому врачу?</p>
              <p class="dk-tile__s">Опишите, что беспокоит. Лаби подскажет специалиста и ближайшее время.</p>
              <button type="button" class="dk-tile__btn" onclick={askLabi}>Спросить Лаби</button>
              <span class="dk-tile__hint" aria-hidden="true">она живёт в углу экрана
                <svg viewBox="0 0 60 40"><path d="M4 6c14 0 28 6 38 22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-dasharray="1 6" /><path d="M34 28l9 2 2-9" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" /></svg>
              </span>
            </li>
          {/if}
          <li class="dk-card"><DocCard {d} {reviewsUrl} slots={{ day: d.day, times: d.times.slice(0, 3).map((t) => ({ t, href: slot(d, t) })) }} /></li>
        {/each}
      </ul>
      {#if filtered.length > shown}
        <button type="button" class="c-btn c-btn--line dk-more" onclick={() => (shown += pageSize)}>Показать ещё {Math.min(pageSize, filtered.length - shown)} из {filtered.length - shown}</button>
      {/if}
    {/if}
  </div>

</div>

<style>
  .dk { display: grid; grid-template-columns: minmax(0, 1fr); gap: clamp(20px, 2.5vw, 32px); }
  .dk > * { min-width: 0; }
  .dk-ask { display: grid; gap: 14px; padding: clamp(16px, 2vw, 24px); border-radius: 32px; background: var(--c-surface); box-shadow: 0 40px 80px -60px rgba(0, 26, 139, 0.6); }
  .dk-ask > * { min-width: 0; }
  .dk-field { position: relative; display: flex; align-items: center; border-radius: var(--c-r-field); background: var(--c-bg); box-shadow: inset 0 0 0 2px transparent; transition: box-shadow 0.2s ease; }
  .dk-field:focus-within { box-shadow: inset 0 0 0 2px var(--c-brand), 0 0 0 6px rgba(0, 26, 139, 0.1); }
  .dk-field__icon { position: absolute; left: 20px; width: 22px; height: 22px; color: var(--c-muted); pointer-events: none; }
  .dk-field input { flex: 1; min-width: 0; min-height: 60px; padding: 0 60px 0 54px; border: 0; background: transparent; font: inherit; font-size: 1.0625rem; font-weight: 500; appearance: none; }
  .dk-field input::-webkit-search-cancel-button { display: none; }
  .dk-field input::placeholder { color: var(--c-muted); opacity: 1; }
  .dk-field input:focus-visible { outline: none; }
  .dk-clear { position: absolute; right: 10px; display: grid; place-items: center; width: 44px; height: 44px; border: 0; border-radius: 50%; background: var(--c-surface); cursor: pointer; }
  .dk-clear svg { width: 18px; height: 18px; }
  .dk-reset { justify-self: start; min-height: 44px; padding: 0 10px; border: 0; background: none; color: var(--c-brand); font-weight: 600; text-decoration: underline; text-underline-offset: 0.2em; cursor: pointer; }
  .dk-count { min-width: 22px; padding: 1px 7px; border-radius: 999px; background: var(--c-brand); color: #fff; font-size: 0.8125rem; font-weight: 700; line-height: 1.4; text-align: center; }

  /* ---------- filter bar ---------- */
  .dk-bar { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 12px; }
  .dk-bar > * { min-width: 0; }

  /* Who: a segmented switch whose thumb slides to the choice. */
  .dk-who { position: relative; display: grid; grid-template-columns: repeat(3, 1fr); align-self: stretch; min-height: 60px; padding: 4px; border-radius: 999px; background: var(--c-bg); }
  .dk-who__thumb { position: absolute; inset: 4px auto 4px 4px; width: calc((100% - 8px) / 3); border-radius: 999px; background: var(--c-brand); box-shadow: 0 8px 18px -10px rgba(0, 26, 139, 0.9); transform: translateX(calc(var(--i, 0) * 100%)); transition: transform 0.38s var(--c-ease); }
  .dk-who__opt { position: relative; display: grid; place-items: center; padding: 0 16px; border-radius: 999px; font-weight: 600; font-size: 0.9375rem; white-space: nowrap; cursor: pointer; transition: color 0.2s ease; }
  .dk-who__opt input { position: absolute; inset: 0; margin: 0; opacity: 0; cursor: pointer; }
  .dk-who__opt:has(input:checked) { color: #fff; }
  .dk-who__opt:has(input:focus-visible) { outline: 2px solid var(--c-focus); outline-offset: 2px; }

  /* Fields: a small label over the value, like a form you are filling in. */
  .dk-fields { display: grid; grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr) minmax(0, 0.9fr) auto; gap: 8px; }
  .dk-fld { position: relative; display: grid; grid-template-columns: minmax(0, 1fr) auto; grid-template-rows: auto auto; align-content: center; column-gap: 8px; min-height: 60px; padding: 8px 14px 8px 20px; border: 0; border-radius: 22px; background: var(--c-bg); color: var(--c-ink); font: inherit; text-align: left; cursor: pointer; transition: background-color 0.15s ease, box-shadow 0.15s ease; }
  .dk-fld:hover { box-shadow: inset 0 0 0 1.5px var(--c-brand-soft-2); }
  .dk-fld:focus-within, .dk-fld:focus-visible { box-shadow: inset 0 0 0 2px var(--c-brand); outline: none; }
  .dk-fld__l { grid-column: 1; font-size: 0.75rem; font-weight: 500; color: var(--c-muted); line-height: 1.2; }
  .dk-fld__v { grid-column: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 1rem; font-weight: 600; line-height: 1.35; }
  .dk-fld__chev { grid-column: 2; grid-row: 1 / 3; align-self: center; width: 20px; height: 20px; color: var(--c-muted); transition: transform 0.25s var(--c-ease); }
  .dk-fld[aria-expanded='true'] .dk-fld__chev { transform: rotate(180deg); }
  .dk-fld[aria-expanded='true'] { box-shadow: inset 0 0 0 2px var(--c-brand); }
  /* A chosen value turns the field into the brand's soft blue, so set filters are seen at a glance. */
  .dk-fld.is-set { background: var(--c-brand-soft); }
  .dk-fld.is-set .dk-fld__v { color: var(--c-brand); }
  .dk-fld--more { display: flex; align-items: center; gap: 8px; padding: 8px 20px; font-weight: 600; white-space: nowrap; }
  .dk-fld--more svg { width: 20px; height: 20px; flex: none; }
  .dk-fld--more .dk-fld__chev { grid-column: auto; grid-row: auto; margin-left: auto; }

  /* ---------- lists under the fields (our own, not the system select) ---------- */
  .dk-pick { position: relative; display: grid; min-width: 0; }
  .dk-pop { position: absolute; z-index: 20; top: calc(100% + 8px); left: 0; display: grid; gap: 8px; min-width: max(100%, 250px); width: max-content; max-width: calc(100vw - 2 * var(--c-gutter)); padding: 8px; border-radius: 22px; background: var(--c-surface); box-shadow: 0 24px 60px -20px rgba(16, 22, 63, 0.35), 0 0 0 1px var(--c-line); }
  .dk-pop--end { left: auto; right: 0; }
  .dk-pop--wide { width: min(600px, calc(100vw - 2 * var(--c-gutter))); padding: 12px; }
  .dk-pop__q { min-height: 48px; padding: 0 18px; border: 0; border-radius: 16px; background: var(--c-bg); font: inherit; font-size: 1rem; appearance: none; }
  .dk-pop__q:focus-visible { outline: 2px solid var(--c-brand); outline-offset: 0; }
  .dk-pop__list { list-style: none; display: grid; gap: 2px; }
  /* Specialties: two columns that scroll down only, never sideways. */
  .dk-pop__grid { list-style: none; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 2px 8px; max-height: min(52dvh, 420px); overflow: hidden auto; overscroll-behavior: contain; }
  .dk-pop__any, .dk-pop__none { grid-column: 1 / -1; }
  .dk-pop__none { padding: 12px; color: var(--c-muted); }
  .dk-opt { display: flex; align-items: center; justify-content: space-between; gap: 12px; width: 100%; min-height: 44px; padding: 6px 12px 6px 14px; border: 0; border-radius: 14px; background: none; color: var(--c-ink); font: inherit; font-size: 0.9375rem; font-weight: 500; line-height: 1.25; text-align: left; cursor: pointer; transition: background-color 0.15s ease, color 0.15s ease; }
  .dk-opt:hover:not(:disabled) { background: var(--c-bg); }
  .dk-opt:focus-visible { outline: 2px solid var(--c-focus); outline-offset: -2px; }
  .dk-opt[aria-pressed='true'] { background: var(--c-brand); color: #fff; font-weight: 600; }
  .dk-opt:disabled { opacity: 0.4; cursor: default; }
  .dk-opt__n { flex: none; min-width: 2ch; color: var(--c-muted); font-size: 0.8125rem; font-weight: 700; text-align: right; font-variant-numeric: tabular-nums; }
  .dk-opt[aria-pressed='true'] .dk-opt__n { color: rgba(255, 255, 255, 0.8); }

  /* Sort: a quiet pill at the end of the bottom row. */
  .dk-foot__end { display: flex; align-items: center; gap: 8px 16px; margin-left: auto; }
  .dk-sortbtn { display: inline-flex; align-items: center; gap: 8px; min-height: 44px; padding: 0 14px 0 18px; border: 0; border-radius: 999px; background: var(--c-bg); color: var(--c-muted); font: inherit; font-size: 0.9375rem; white-space: nowrap; cursor: pointer; transition: box-shadow 0.15s ease; }
  .dk-sortbtn b { color: var(--c-ink); font-weight: 600; }
  .dk-sortbtn:hover { box-shadow: inset 0 0 0 1.5px var(--c-brand-soft-2); }
  .dk-sortbtn:focus-visible { outline: 2px solid var(--c-focus); outline-offset: 2px; }
  .dk-sortbtn .dk-fld__chev { width: 18px; height: 18px; }
  .dk-sortbtn[aria-expanded='true'] .dk-fld__chev, .dk-fld--more[aria-expanded='true'] .dk-fld__chev { transform: rotate(180deg); }


  /* Bottom row of the card: quick ticks on the left, sort order on the right. */
  .dk-foot { grid-column: 1 / -1; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 20px; }
  .dk-ticks { display: flex; min-width: 0; flex-wrap: wrap; gap: 4px 22px; }
  .dk-tick { display: inline-flex; align-items: center; gap: 10px; min-height: 40px; font-size: 0.9375rem; cursor: pointer; }
  .dk-tick input { appearance: none; flex: none; display: grid; place-items: center; width: 22px; height: 22px; margin: 0; border-radius: 7px; box-shadow: inset 0 0 0 1.5px var(--c-line-strong); background: var(--c-surface); cursor: pointer; transition: background-color 0.15s ease, box-shadow 0.15s ease; }
  .dk-tick input::after { content: ''; width: 11px; height: 6px; border: solid #fff; border-width: 0 0 2.2px 2.2px; transform: translateY(-1px) rotate(-45deg) scale(0); transition: transform 0.2s var(--c-ease); }
  .dk-tick input:checked { background: var(--c-accent); box-shadow: none; }
  .dk-tick input:checked::after { transform: translateY(-1px) rotate(-45deg) scale(1); }
  .dk-tick input:focus-visible { outline: 2px solid var(--c-focus); outline-offset: 2px; }
  .dk-tick:hover input:not(:checked) { box-shadow: inset 0 0 0 1.5px var(--c-brand); }

  /* ---------- «Не знаете, к кому?»: a tile that hands the visitor over to Labi ---------- */
  .dk-tile { position: relative; display: grid; align-content: start; gap: 12px; padding: 24px 22px; border-radius: 26px; overflow: hidden; color: #fff;
    background: radial-gradient(120% 70% at 100% 100%, rgba(232, 108, 0, 0.95), rgba(232, 108, 0, 0) 60%), linear-gradient(160deg, #001a8b 10%, #2a3fc4 70%); }
  .dk-tile__t { margin: 0; font-size: 1.5rem; font-weight: 700; line-height: 1.15; letter-spacing: -0.02em; text-wrap: balance; }
  .dk-tile__s { margin: 0; font-size: 0.9375rem; line-height: 1.45; color: rgba(255, 255, 255, 0.86); }
  .dk-tile__btn { justify-self: start; min-height: 48px; margin-top: 4px; padding: 0 22px; border: 0; border-radius: 16px; background: #fff; color: var(--c-brand); font: inherit; font-weight: 700; cursor: pointer; transition: transform 0.25s var(--c-ease); }
  .dk-tile__btn:hover { transform: translateY(-2px); }
  .dk-tile__btn:focus-visible { outline: 3px solid #fff; outline-offset: 3px; }
  .dk-tile__hint { position: absolute; right: 18px; bottom: 16px; display: flex; align-items: flex-end; gap: 4px; font-size: 0.8125rem; font-weight: 600; color: rgba(255, 255, 255, 0.92); }
  .dk-tile__hint svg { width: 46px; height: 32px; }

  /* ---------- results ---------- */
  .dk-results { display: grid; grid-template-columns: minmax(0, 1fr); gap: 20px; min-width: 0; }
  .dk-results > * { min-width: 0; }

  .dk-grid { list-style: none; display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 240px), 1fr)); gap: 24px 16px; }
  .dk-card { min-width: 0; }
  .dk-more { justify-self: center; }
  .dk-empty { display: grid; gap: 12px; padding: 24px; border-radius: var(--c-r-card); background: var(--c-surface); }
  .dk-empty p { margin: 0; }
  .dk-empty ul { list-style: none; display: flex; flex-wrap: wrap; gap: 8px; }

  /* ---------- «Ещё фильтры»: unfold inside the card, under the bar ---------- */
  .dk-xtra { grid-column: 1 / -1; display: grid; gap: 18px; padding: 20px 22px; border-radius: 24px; background: var(--c-bg); }
  .dk-xtra__grid { display: flex; flex-wrap: wrap; gap: 18px 40px; }
  .dk-xtra__wide { flex-basis: 100%; }
  .dk-xtra__foot { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 8px 16px; }
  .dk-group { display: grid; gap: 8px; min-width: 0; }
  .dk-label { font-size: 0.875rem; font-weight: 600; }
  .dk-pills { display: flex; flex-wrap: wrap; gap: 6px; }
  .dk-pills button { min-height: 42px; padding: 0 16px; border: 0; border-radius: 999px; background: var(--c-surface); color: var(--c-ink); font: inherit; font-size: 0.875rem; font-weight: 500; white-space: nowrap; cursor: pointer; transition: background-color 0.15s ease, color 0.15s ease, box-shadow 0.15s ease; }
  .dk-pills button:hover { box-shadow: inset 0 0 0 1.5px var(--c-brand); }
  .dk-pills button:focus-visible { outline: 2px solid var(--c-focus); outline-offset: 2px; }
  .dk-pills button[aria-pressed='true'] { background: var(--c-brand); color: #fff; box-shadow: none; }
  @media (prefers-reduced-motion: reduce) { .dk-who__thumb, .dk-fld__chev, .dk-tick input::after { transition: none; } }

  @media (max-width: 1180px) {
    .dk-bar { grid-template-columns: minmax(0, 1fr); }
    .dk-who { justify-self: start; min-width: min(100%, 420px); }
  }
  @media (max-width: 760px) {
    .dk-fields { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
    .dk-pick--spec { grid-column: 1 / -1; }
    .dk-pop--wide { width: 100%; }
    .dk-fld--more { grid-column: 1 / -1; justify-content: center; min-height: 52px; }
    .dk-fld--more .dk-fld__chev { margin-left: 0; }
  }
  @media (max-width: 640px) {
    .dk-ask { border-radius: 28px; padding: 16px; }
    .dk-field input { min-height: 54px; padding: 0 52px 0 48px; }
    .dk-field__icon { left: 16px; }
    .dk-who { min-width: 0; justify-self: stretch; min-height: 52px; }
    .dk-who__opt { padding: 0 6px; font-size: 0.875rem; }
    .dk-fld { min-height: 56px; padding: 8px 10px 8px 16px; border-radius: 18px; }
    .dk-ticks { flex-wrap: nowrap; gap: 18px; overflow-x: auto; scrollbar-width: none; margin-inline: -16px; padding-inline: 16px; }
    .dk-ticks::-webkit-scrollbar { display: none; }
    .dk-ticks { mask-image: linear-gradient(to right, #000 calc(100% - 40px), transparent); padding-right: 40px; }
    .dk-tick { flex: none; }
    .dk-foot { display: grid; grid-template-columns: minmax(0, 1fr); }
    .dk-foot__end { margin-left: 0; }
    .dk-pick--sort { flex: 1; min-width: 0; }
    .dk-sortbtn { width: 100%; justify-content: space-between; }
    .dk-xtra { padding: 16px; }
    .dk-xtra__grid { gap: 16px; }
    .dk-xtra__done { width: 100%; }
    .dk-grid { grid-template-columns: 1fr 1fr; gap: 14px 10px; }
    .dk-tile { grid-column: 1 / -1; padding: 20px 18px 56px; }
    .dk-tile__t { font-size: 1.25rem; }
  }
  @media (max-width: 420px) { .dk-pop__grid { grid-template-columns: minmax(0, 1fr); } }
  @media (max-width: 359px) { .dk-grid { grid-template-columns: 1fr; } .dk-fields { grid-template-columns: minmax(0, 1fr); } .dk-who__opt { padding: 0 2px; font-size: 0.8125rem; } }
</style>
