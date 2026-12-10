<script lang="ts">
  // Catalogue: one assistant line understands a phrase ("детский ЛОР рядом с Горьковской, завтра")
  // and turns it into filters shown as removable chips. The filter bar (who, specialty, clinic, day, ticks), «Ещё фильтры» and the sort share the same state.
  // Each doctor is a vertical card (DocCard.svelte) with «Записаться»; time is chosen on the doctor page.
  // Free days and times are DEMO data; the clinic's backend replaces them with the Infoclinica schedule.
  import { onMount } from 'svelte';
  import { fly } from 'svelte/transition';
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
  let specOpen = $state(false);
  let specQ = $state('');
  let specBox: HTMLElement | undefined = $state();
  let specBtn: HTMLButtonElement | undefined = $state();
  let dlg: HTMLDialogElement | undefined = $state();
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
  // Stories: the ten most common specialties as round portraits of real doctors, like stories in a messenger.
  // Order and faces are fixed (counted over the whole clinic), so the row doesn't jump while filters change.
  const STORIES = (() => {
    const used = new Set<string>();
    return SPECS.map((s) => ({ s, all: doctors.filter((d) => s.stems.some((x) => norm(d.role).includes(x))) }))
      .filter((x) => x.all.length).sort((a, b) => b.all.length - a.all.length).slice(0, 10)
      .map(({ s, all }) => { const face = all.find((d) => d.photo && !used.has(d.id)) ?? all.find((d) => d.photo); if (face) used.add(face.id); return { label: s.label, photo: face?.photo ?? null }; });
  })();
  const railN = (label: string) => rail.find((r) => r.label === label)?.n ?? 0;
  // «Не знаете, к кому?» sits in the grid after the second row and wakes Labi in the corner.
  const TILE_AT = 7;
  function askLabi() {
    const btn = document.querySelector<HTMLButtonElement>('.c-labi__btn');
    if (btn && btn.getAttribute('aria-expanded') !== 'true') btn.click();
  }
  function closeSpec(focus = false) { specOpen = false; specQ = ''; if (focus) specBtn?.focus(); }
  function chooseSpec(label: string) { setManual('spec', label); closeSpec(true); }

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
  function pickSpec(label: string) { setManual('spec', spec?.label === label ? '' : label); }
  function resetFilters() { const m = { ...manual }; for (const k of ['part', 'gender', 'exp', 'price'] as const) delete m[k]; m.group = parsed.group ? '' : undefined; manual = m; shown = pageSize; }
  function resetAll() { phrase = ''; manual = {}; shown = pageSize; prevParsed = { frags: {} }; }

  const plural = (n: number, one: string, few: string, many: string) => { const m10 = n % 10, m100 = n % 100; return m10 === 1 && m100 !== 11 ? one : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? few : many; };
  const slot = (d: CDoc, t: string) => `${d.href}?day=${encodeURIComponent(d.day)}&time=${encodeURIComponent(t)}#booking`;
  let summary = $derived(
    filtered.length === 0 ? 'Таких врачей нет.'
      : `${filtered.length} ${plural(filtered.length, 'врач', 'врача', 'врачей')}${chips.length ? '' : ' в клинике'}`
  );

  function openFilters() { dlg?.showModal(); }
  function closeFilters() { dlg?.close(); }

  onMount(() => {
    reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const p = new URLSearchParams(location.search);
    const q = p.get('q');
    if (q) { phrase = q; prevParsed = parse(q); }
    if (p.get('kids') === '1') manual = { ...manual, who: 'kids' };
    if (p.get('group')) manual = { ...manual, group: p.get('group')! };
    const away = (e: PointerEvent) => { if (specOpen && specBox && !specBox.contains(e.target as Node)) closeSpec(); };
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

{#snippet chev()}<svg class="dk-fld__chev" viewBox="0 0 24 24" aria-hidden="true"><path d="m7 10 5 5 5-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" /></svg>{/snippet}

<div class="dk">
  <nav class="dk-stories" aria-label="Популярные специальности">
    <ul class="dk-stories__list">
      <li><button type="button" class="dk-story" aria-pressed={!spec} onclick={() => setManual('spec', '')}>
        <span class="dk-story__ring"><span class="dk-story__all">{railBase.length}</span></span>
        <span class="dk-story__l">Все</span>
      </button></li>
      {#each STORIES as st (st.label)}
        {@const n = railN(st.label)}
        <li><button type="button" class="dk-story" aria-pressed={spec?.label === st.label} disabled={!n && spec?.label !== st.label} onclick={() => pickSpec(st.label)}>
          <span class="dk-story__ring">{#if st.photo}<img src={st.photo} alt="" loading="lazy" width="80" height="80" />{/if}<span class="dk-story__n">{n}</span></span>
          <span class="dk-story__l">{st.label}</span>
        </button></li>
      {/each}
    </ul>
  </nav>

  <div class="dk-ask">
    <!-- A plain search: a name or a specialty. It still understands «детский ЛОР завтра» and turns it into filters below. -->
    <div class="dk-field">
      <svg class="dk-field__icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" stroke-width="2" /><path d="m16 16 4 4" stroke="currentColor" stroke-width="2" stroke-linecap="round" /></svg>
      <label class="c-sr" for="dk-phrase">Имя врача или специальность</label>
      <input id="dk-phrase" type="search" bind:value={phrase} oninput={onPhrase} onkeydown={(e) => e.key === 'Enter' && e.preventDefault()} placeholder="Имя врача или специальность" autocomplete="off" enterkeyhint="search" />
      {#if phrase}<button type="button" class="dk-clear" onclick={() => { phrase = ''; onPhrase(); }} aria-label="Очистить поиск"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round" /></svg></button>{/if}
    </div>
    {#if chips.length}
      <div class="dk-understood">
        <span class="dk-understood__t">Выбрано:</span>
        <ul class="dk-chips">
          {#each chips as ch (ch.key)}
            <li in:fly={{ y: 8, duration: reduce ? 0 : 220, easing: cubicOut }}>
              <button type="button" class="dk-chip" class:is-manual={ch.from === 'manual'} onclick={() => removeChip(ch)} aria-label={`Убрать: ${ch.label}`}>
                {ch.label}
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7 7 17" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" /></svg>
              </button>
            </li>
          {/each}
          <li><button type="button" class="dk-reset" onclick={resetAll}>Сбросить всё</button></li>
        </ul>
      </div>
    {/if}

    <!-- The filter bar: who, then three fields that read like a sentence — specialty, clinic, day. -->
    <div class="dk-bar" aria-label="Фильтры" role="group">
      <div class="dk-who" role="radiogroup" aria-label="Кому" style={`--i: ${['all', 'adults', 'kids'].indexOf(who)}`}>
        <span class="dk-who__thumb" aria-hidden="true"></span>
        {#each [['all', 'Все врачи'], ['adults', 'Взрослым'], ['kids', 'Детям']] as [v, l]}
          <label class="dk-who__opt"><input type="radio" name="dk-who" value={v} checked={who === v} onchange={() => setManual('who', v as Who)} /><span>{l}</span></label>
        {/each}
      </div>

      <div class="dk-fields">
        <div class="dk-specbox" bind:this={specBox}>
          <button type="button" class="dk-fld" class:is-set={!!spec} bind:this={specBtn} aria-expanded={specOpen} aria-controls="dk-specpanel" onclick={() => (specOpen ? closeSpec() : (specOpen = true))}>
            <span class="dk-fld__l">Специальность</span>
            <span class="dk-fld__v">{spec?.label ?? 'Любая'}</span>
            {@render chev()}
          </button>
          {#if specOpen}
            <div class="dk-specpanel" id="dk-specpanel" role="dialog" aria-label="Выбор специальности" tabindex="-1"
              onkeydown={(e) => e.key === 'Escape' && closeSpec(true)}
              in:fly={{ y: -6, duration: reduce ? 0 : 180, easing: cubicOut }}>
              <!-- svelte-ignore a11y_autofocus -->
              <input class="dk-specpanel__q" type="search" bind:value={specQ} placeholder="Найти специальность" aria-label="Найти специальность" autocomplete="off" autofocus />
              <ul class="dk-specpanel__list">
                <li><button type="button" class="dk-specopt" aria-pressed={!spec} onclick={() => chooseSpec('')}><span>Любая специальность</span><span class="dk-specopt__n">{railBase.length}</span></button></li>
                {#each specList as s (s.label)}
                  <li><button type="button" class="dk-specopt" aria-pressed={spec?.label === s.label} onclick={() => chooseSpec(s.label)}><span>{s.label}</span><span class="dk-specopt__n">{s.n}</span></button></li>
                {:else}
                  <li class="dk-specpanel__none">Такой специальности нет. Опишите жалобу Лаби в углу экрана, она подскажет врача.</li>
                {/each}
              </ul>
            </div>
          {/if}
        </div>

        <label class="dk-fld" class:is-set={!!address}>
          <span class="dk-fld__l">Клиника</span>
          <span class="dk-fld__v">{address ? addrTitle(address) : 'Любая'}</span>
          <select class="dk-fld__sel" value={address} onchange={(e) => setManual('address', (e.currentTarget as HTMLSelectElement).value)}>
            <option value="">Любая</option>
            {#each addresses as a}<option value={a.id}>{a.title}</option>{/each}
          </select>
          {@render chev()}
        </label>

        <label class="dk-fld" class:is-set={!!day}>
          <span class="dk-fld__l">Дата приёма</span>
          <span class="dk-fld__v">{day || 'Любая'}</span>
          <select class="dk-fld__sel" value={day} onchange={(e) => setManual('day', (e.currentTarget as HTMLSelectElement).value)}>
            <option value="">Любая</option>
            {#each days as d}<option value={d}>{d}</option>{/each}
          </select>
          {@render chev()}
        </label>

        <button type="button" class="dk-fld dk-fld--more" class:is-set={moreCount > 0} onclick={openFilters} aria-haspopup="dialog">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h4M12 17h8" stroke="currentColor" stroke-width="2" stroke-linecap="round" /><circle cx="16" cy="7" r="2.2" fill="none" stroke="currentColor" stroke-width="2" /><circle cx="10" cy="17" r="2.2" fill="none" stroke="currentColor" stroke-width="2" /></svg>
          <span>Ещё фильтры</span>{#if moreCount}<span class="dk-count">{moreCount}</span>{/if}
        </button>
      </div>

      <div class="dk-ticks">
        <label class="dk-tick"><input type="checkbox" checked={manual.price === 'free'} onchange={() => toggle('price', 'free')} /><span>Бесплатная консультация</span></label>
        <label class="dk-tick"><input type="checkbox" checked={!!manual.rated} onchange={() => toggle('rated', true)} /><span>Рейтинг 4,5 и выше</span></label>
        <label class="dk-tick"><input type="checkbox" checked={!!manual.degree} onchange={() => toggle('degree', true)} /><span>Кандидат или доктор наук</span></label>
      </div>
    </div>
  </div>

  <div class="dk-results">
    <div class="dk-head">
      <div class="dk-answer-wrap">
        <p class="dk-answer" role="status" aria-live="polite">{summary}</p>
        <p class="c-honest dk-honest">Свободное время в макете условное, на сайте придёт из расписания клиники.</p>
      </div>
      <label class="dk-sort">
        <span class="dk-sort__l">Сначала</span>
        <select bind:value={sort} onchange={() => (shown = pageSize)}>
          {#each Object.entries(SORTS) as [k, s]}<option value={k}>{s.label.toLowerCase()}</option>{/each}
        </select>
      </label>
    </div>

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

  <dialog class="dk-sheet" bind:this={dlg} aria-labelledby="dk-sheet-t" onclick={(e) => e.target === dlg && closeFilters()}>
    <div class="dk-sheet__in">
      <div class="dk-sheet__head">
        <h2 id="dk-sheet-t" class="dk-sheet__t">Ещё фильтры</h2>
        <button type="button" class="dk-clear dk-sheet__x" onclick={closeFilters} aria-label="Закрыть фильтры"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round" /></svg></button>
      </div>
      <div class="dk-panel dk-sheet__body">
        {@render seg('m', 'part', 'Удобное время', [['morning', 'Утром'], ['day', 'Днём'], ['evening', 'Вечером']], (v) => manual.part === v, (v) => toggle('part', v as Part))}
        <label class="dk-group">
          <span class="dk-label">Направление</span>
          <select value={group} onchange={(e) => setManual('group', (e.currentTarget as HTMLSelectElement).value)}>
            <option value="">Любое</option>
            {#each groups as g}<option value={g.id}>{g.title}</option>{/each}
          </select>
        </label>
        {@render seg('m', 'gender', 'Врач', [['f', 'Женщина'], ['m', 'Мужчина']], (v) => manual.gender === v, (v) => toggle('gender', v as 'f' | 'm'))}
        {@render seg('m', 'exp', 'Опыт', [['5', 'от 5 лет'], ['10', 'от 10 лет'], ['20', 'от 20 лет']], (v) => manual.exp === Number(v), (v) => toggle('exp', Number(v)))}
        {@render seg('m', 'price', 'Первичный приём', [['free', 'Бесплатно'], ['2000', 'до 2 000 ₽'], ['3000', 'до 3 000 ₽']], (v) => manual.price === v, (v) => toggle('price', v as PriceF))}
        {#if moreCount}<button type="button" class="dk-reset" onclick={resetFilters}>Сбросить эти фильтры</button>{/if}
      </div>
      <div class="dk-sheet__foot">
        <button type="button" class="c-btn c-btn--primary" onclick={closeFilters}>{filtered.length ? `Показать ${filtered.length} ${plural(filtered.length, 'врача', 'врачей', 'врачей')}` : 'Никого не нашёл, вернуться'}</button>
      </div>
    </div>
  </dialog>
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
  .dk-understood { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
  .dk-understood__t { font-weight: 600; }
  .dk-chips { list-style: none; display: flex; flex-wrap: wrap; gap: 8px; }
  .dk-chip { display: inline-flex; align-items: center; gap: 8px; min-height: 44px; padding: 0 12px 0 18px; border: 0; border-radius: 999px; background: var(--c-brand); color: #fff; font-weight: 600; cursor: pointer; transition: background-color 0.15s ease; }
  .dk-chip.is-manual { background: var(--c-ink); }
  .dk-chip:hover { background: var(--c-brand-hover); }
  .dk-chip svg { width: 18px; height: 18px; opacity: 0.85; }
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
  /* A chosen value turns the field into the brand's soft blue, so set filters are seen at a glance. */
  .dk-fld.is-set { background: var(--c-brand-soft); }
  .dk-fld.is-set .dk-fld__v { color: var(--c-brand); }
  /* The real select covers the whole field, invisible, so a click anywhere opens the native list. */
  .dk-fld__sel { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; border: 0; opacity: 0; font-size: 1rem; cursor: pointer; }
  .dk-fld--more { display: flex; align-items: center; gap: 8px; padding: 8px 20px; font-weight: 600; white-space: nowrap; }
  .dk-fld--more svg { width: 20px; height: 20px; flex: none; }

  .dk-specbox { position: relative; display: grid; min-width: 0; }
  .dk-specpanel { position: absolute; z-index: 20; top: calc(100% + 8px); left: 0; width: min(640px, calc(100vw - 2 * var(--c-gutter))); display: grid; gap: 10px; padding: 12px; border-radius: 24px; background: var(--c-surface); box-shadow: 0 24px 60px -20px rgba(16, 22, 63, 0.35), 0 0 0 1px var(--c-line); }
  .dk-specpanel__q { min-height: 48px; padding: 0 18px; border: 0; border-radius: 16px; background: var(--c-bg); font: inherit; font-size: 1rem; }
  .dk-specpanel__q:focus-visible { outline: 2px solid var(--c-brand); outline-offset: 0; }
  .dk-specpanel__list { list-style: none; columns: 2; column-gap: 8px; max-height: min(52dvh, 440px); overflow-y: auto; overscroll-behavior: contain; }
  .dk-specpanel__list > li { break-inside: avoid; padding-bottom: 2px; }
  /* Alphabet runs down each column; «Любая» spans the top. */
  .dk-specpanel__list > li:first-child { column-span: all; }
  .dk-specpanel__none { column-span: all; padding: 12px; color: var(--c-muted); }
  .dk-specopt { display: flex; align-items: center; justify-content: space-between; gap: 10px; width: 100%; min-height: 44px; padding: 0 10px 0 14px; border: 0; border-radius: 14px; background: none; color: var(--c-ink); font: inherit; font-size: 0.9375rem; font-weight: 500; text-align: left; cursor: pointer; }
  .dk-specopt:hover { background: var(--c-bg); }
  .dk-specopt[aria-pressed='true'] { background: var(--c-brand); color: #fff; font-weight: 600; }
  .dk-specopt__n { flex: none; min-width: 28px; color: var(--c-muted); font-size: 0.8125rem; font-weight: 700; text-align: right; font-variant-numeric: tabular-nums; }
  .dk-specopt[aria-pressed='true'] .dk-specopt__n { color: rgba(255, 255, 255, 0.8); }

  /* Ticks: the three filters people reach for most, one click each. */
  .dk-ticks { grid-column: 1 / -1; display: flex; flex-wrap: wrap; gap: 4px 22px; }
  .dk-tick { display: inline-flex; align-items: center; gap: 10px; min-height: 40px; font-size: 0.9375rem; cursor: pointer; }
  .dk-tick input { appearance: none; flex: none; display: grid; place-items: center; width: 22px; height: 22px; margin: 0; border-radius: 7px; box-shadow: inset 0 0 0 1.5px var(--c-line-strong); background: var(--c-surface); cursor: pointer; transition: background-color 0.15s ease, box-shadow 0.15s ease; }
  .dk-tick input::after { content: ''; width: 11px; height: 6px; border: solid #fff; border-width: 0 0 2.2px 2.2px; transform: translateY(-1px) rotate(-45deg) scale(0); transition: transform 0.2s var(--c-ease); }
  .dk-tick input:checked { background: var(--c-accent); box-shadow: none; }
  .dk-tick input:checked::after { transform: translateY(-1px) rotate(-45deg) scale(1); }
  .dk-tick input:focus-visible { outline: 2px solid var(--c-focus); outline-offset: 2px; }
  .dk-tick:hover input:not(:checked) { box-shadow: inset 0 0 0 1.5px var(--c-brand); }

  /* ---------- stories: popular specialties as round portraits ---------- */
  .dk-stories { margin-inline: calc(var(--c-gutter) * -1); }
  .dk-stories__list { list-style: none; display: flex; gap: 4px; overflow-x: auto; scrollbar-width: none; padding: 4px var(--c-gutter) 2px; scroll-padding-inline: var(--c-gutter); }
  .dk-stories__list::-webkit-scrollbar { display: none; }
  .dk-stories__list > li { flex: none; }
  .dk-story { display: grid; justify-items: center; align-content: start; gap: 8px; width: 104px; padding: 4px 2px 6px; border: 0; border-radius: 20px; background: none; color: var(--c-ink); font: inherit; cursor: pointer; -webkit-tap-highlight-color: transparent; }
  .dk-story:disabled { cursor: default; opacity: 0.4; }
  .dk-story:focus-visible { outline: 3px solid var(--c-focus); outline-offset: 0; }
  /* The ring: quiet by default; the chosen one gets the logo's blue-to-orange and turns once. */
  .dk-story__ring { --a: 0deg; position: relative; display: grid; place-items: center; width: 84px; height: 84px; padding: 3px; border-radius: 50%; background: var(--c-line); transition: background 0.2s ease, transform 0.35s var(--c-ease); }
  .dk-story__ring img, .dk-story__all { display: block; box-sizing: border-box; width: 100%; height: auto; aspect-ratio: 1; border-radius: 50%; border: 3px solid var(--c-bg); object-fit: cover; object-position: 50% 15%; background: var(--c-surface); }
  .dk-story__all { display: grid; place-items: center; box-sizing: border-box; background: var(--c-brand); color: #fff; font-size: 1.25rem; font-weight: 700; font-variant-numeric: tabular-nums; }
  .dk-story__n { position: absolute; right: -2px; bottom: 0; min-width: 26px; padding: 2px 7px; border-radius: 999px; background: var(--c-surface); box-shadow: 0 0 0 2px var(--c-bg); color: var(--c-ink); font-size: 0.75rem; font-weight: 700; text-align: center; font-variant-numeric: tabular-nums; }
  .dk-story__l { max-width: 100%; font-size: 0.8125rem; font-weight: 600; line-height: 1.2; text-align: center; text-wrap: balance; }
  .dk-story[aria-pressed='true'] .dk-story__ring { background: conic-gradient(from var(--a), #001a8b, #3c55e6, #e86c00, #ffb067, #001a8b); }
  .dk-story[aria-pressed='true'] .dk-story__l { color: var(--c-brand); }
  @media (hover: hover) { .dk-story:not(:disabled):hover .dk-story__ring { transform: translateY(-3px); } }
  @property --a { syntax: '<angle>'; inherits: false; initial-value: 0deg; }
  @media (prefers-reduced-motion: no-preference) {
    .dk-story[aria-pressed='true'] .dk-story__ring { animation: dk-spin 0.9s var(--c-ease); }
  }
  @keyframes dk-spin { from { --a: -180deg; } to { --a: 0deg; } }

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
  .dk-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px 20px; }
  .dk-answer-wrap { display: grid; gap: 2px; }
  .dk-answer { margin: 0; font-size: 1.125rem; font-weight: 600; }
  .dk-honest { font-size: 0.8125rem; }
  .dk-sort { display: flex; align-items: center; gap: 4px; min-height: 44px; padding: 0 4px 0 16px; border-radius: 999px; background: var(--c-surface); box-shadow: inset 0 0 0 1px var(--c-line); font-size: 0.9375rem; color: var(--c-muted); }
  .dk-sort select { min-height: 42px; padding: 0 34px 0 6px; border: 0; border-radius: 999px; background-color: transparent; appearance: none; font-size: 0.9375rem; font-weight: 600; color: var(--c-ink); cursor: pointer;
    background-image: linear-gradient(45deg, transparent 50%, currentColor 50%), linear-gradient(135deg, currentColor 50%, transparent 50%); background-position: calc(100% - 18px) 50%, calc(100% - 12px) 50%; background-size: 6px 6px; background-repeat: no-repeat; }

  .dk-grid { list-style: none; display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 240px), 1fr)); gap: 24px 16px; }
  .dk-card { min-width: 0; }
  .dk-more { justify-self: center; }
  .dk-empty { display: grid; gap: 12px; padding: 24px; border-radius: var(--c-r-card); background: var(--c-surface); }
  .dk-empty p { margin: 0; }
  .dk-empty ul { list-style: none; display: flex; flex-wrap: wrap; gap: 8px; }

  /* ---------- «Ещё фильтры»: a drawer on desktop, a bottom sheet on phones ---------- */
  .dk-panel { display: grid; gap: 18px; }
  .dk-group { display: grid; gap: 8px; min-width: 0; margin: 0; padding: 0; border: 0; }
  .dk-label { padding: 0; font-size: 0.875rem; font-weight: 600; }
  .dk-group select { width: 100%; min-height: 44px; padding: 0 40px 0 14px; border: 0; border-radius: var(--c-r-s); background-color: var(--c-bg); appearance: none; font-size: 1rem; text-overflow: ellipsis;
    background-image: linear-gradient(45deg, transparent 50%, currentColor 50%), linear-gradient(135deg, currentColor 50%, transparent 50%); background-position: calc(100% - 20px) 50%, calc(100% - 14px) 50%; background-size: 6px 6px; background-repeat: no-repeat; }
  .dk-pills { display: grid; grid-template-columns: repeat(auto-fit, minmax(80px, 1fr)); gap: 6px; }
  .dk-pills button { min-height: 44px; padding: 0 8px; border: 0; border-radius: 999px; background: var(--c-bg); font-weight: 500; font-size: 0.875rem; cursor: pointer; white-space: nowrap; transition: background-color 0.15s ease, color 0.15s ease; }
  .dk-pills button:hover { background: var(--c-brand-soft); }
  .dk-pills button[aria-pressed='true'] { background: var(--c-brand); color: #fff; }

  .dk-sheet { width: min(560px, 100%); max-width: 100%; max-height: min(88dvh, 900px); margin: auto auto 0; padding: 0; border: 0; border-radius: 28px 28px 0 0; background: var(--c-surface); color: var(--c-ink); }
  .dk-sheet::backdrop { background: rgba(16, 22, 63, 0.45); }
  .dk-sheet__in { display: grid; grid-template-rows: auto minmax(0, 1fr) auto; max-height: inherit; height: 100%; }
  .dk-sheet__head { position: relative; display: flex; align-items: center; min-height: 64px; padding: 8px 20px; border-bottom: 1px solid var(--c-line); }
  .dk-sheet__t { font-size: 1.25rem; }
  .dk-sheet__x { top: 10px; background: var(--c-bg); }
  .dk-sheet__body { overflow-y: auto; overscroll-behavior: contain; align-content: start; padding: 18px 20px 24px; }
  .dk-sheet__foot { padding: 12px 20px calc(12px + env(safe-area-inset-bottom)); border-top: 1px solid var(--c-line); }
  .dk-sheet__foot .c-btn { width: 100%; }
  @media (min-width: 1024px) {
    .dk-sheet { width: 420px; height: 100dvh; max-height: 100dvh; margin: 0 0 0 auto; border-radius: 28px 0 0 28px; }
  }
  @media (prefers-reduced-motion: no-preference) {
    .dk-sheet[open] { animation: dk-up 0.32s var(--c-ease); }
    @media (min-width: 1024px) { .dk-sheet[open] { animation-name: dk-in; } }
  }
  @keyframes dk-up { from { transform: translateY(24px); opacity: 0; } }
  @keyframes dk-in { from { transform: translateX(32px); opacity: 0; } }
  @media (prefers-reduced-motion: reduce) { .dk-who__thumb, .dk-fld__chev, .dk-tick input::after { transition: none; } }

  @media (max-width: 1180px) {
    .dk-bar { grid-template-columns: minmax(0, 1fr); }
    .dk-who { justify-self: start; min-width: min(100%, 420px); }
  }
  @media (max-width: 760px) {
    .dk-fields { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }
    .dk-specbox { grid-column: 1 / -1; }
    .dk-specpanel { width: 100%; }
    .dk-fld--more { grid-column: 1 / -1; justify-content: center; min-height: 52px; }
  }
  @media (max-width: 640px) {
    .dk-ask { border-radius: 28px; padding: 16px; }
    .dk-field input { min-height: 54px; padding: 0 52px 0 48px; }
    .dk-field__icon { left: 16px; }
    .dk-who { min-width: 0; justify-self: stretch; min-height: 52px; }
    .dk-who__opt { padding: 0 6px; font-size: 0.875rem; }
    .dk-fld { min-height: 56px; padding: 8px 10px 8px 16px; border-radius: 18px; }
    .dk-specpanel__list { columns: 1; max-height: 50dvh; }
    .dk-ticks { flex-wrap: nowrap; gap: 18px; overflow-x: auto; scrollbar-width: none; margin-inline: -16px; padding-inline: 16px; }
    .dk-ticks::-webkit-scrollbar { display: none; }
    .dk-ticks { mask-image: linear-gradient(to right, #000 calc(100% - 40px), transparent); padding-right: 40px; }
    .dk-tick { flex: none; }
    .dk-sort { flex: 1; min-width: 0; }
    .dk-sort select { flex: 1; min-width: 0; text-overflow: ellipsis; }
    .dk-grid { grid-template-columns: 1fr 1fr; gap: 14px 10px; }
    .dk-tile { grid-column: 1 / -1; padding: 20px 18px 56px; }
    .dk-tile__t { font-size: 1.25rem; }
    .dk-story { width: 84px; gap: 6px; }
    .dk-story__ring { width: 70px; height: 70px; }
    .dk-story__l { font-size: 0.75rem; }
  }
  @media (max-width: 359px) { .dk-grid { grid-template-columns: 1fr; } .dk-fields { grid-template-columns: minmax(0, 1fr); } }
</style>
