<script lang="ts">
  // Direction C catalogue: one assistant line understands a phrase ("детский ЛОР рядом с Горьковской, завтра")
  // and turns it into filters shown as removable chips. The specialty rail, the filter panel and the sort share the same state.
  // Each doctor is a «талон»: who the doctor is on top, the nearest free time and «Записаться» on the tear-off part.
  // Free days and times are DEMO data; the clinic's backend replaces them with the Infoclinica schedule.
  import { onMount } from 'svelte';
  import { fly } from 'svelte/transition';
  import { cubicOut } from 'svelte/easing';
  import type { CDoc } from './data';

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
  let railOpen = $state(false);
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
  const RAIL_SHORT = 11;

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
  let filterCount = $derived(chips.filter((c) => c.key !== 'spec' && c.key !== 'text').length);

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
  function resetFilters() { const m: Manual = {}; if (manual.spec !== undefined) m.spec = manual.spec; manual = { ...m, who: parsed.who ? 'all' : undefined, group: parsed.group ? '' : undefined, address: parsed.address ? '' : undefined, day: parsed.day ? '' : undefined }; shown = pageSize; }
  function resetAll() { phrase = ''; manual = {}; shown = pageSize; prevParsed = { frags: {} }; }
  function example(t: string) { phrase = t; manual = {}; prevParsed = parse(t); shown = pageSize; }

  const rub = (n: number) => new Intl.NumberFormat('ru-RU').format(n) + ' ₽';
  const fmt = (n: number) => n.toLocaleString('ru-RU', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const plural = (n: number, one: string, few: string, many: string) => { const m10 = n % 10, m100 = n % 100; return m10 === 1 && m100 !== 11 ? one : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? few : many; };
  const slot = (d: CDoc, t: string) => `${d.href}?day=${encodeURIComponent(d.day)}&time=${encodeURIComponent(t)}#booking`;
  const shortAddr = (id: string) => addrTitle(id).replace(/^ул\.\s*/, '').replace(/\s*шоссе/, ' ш.');
  let summary = $derived(
    filtered.length === 0 ? 'Таких врачей не нашёл.'
      : `Нашёл ${filtered.length} ${plural(filtered.length, 'врача', 'врачей', 'врачей')}${chips.length ? '' : ' в клинике'}.${sort === 'soon' ? ' Сначала те, у кого раньше свободно.' : ''}`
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
  });
  const EXAMPLES = ['Детский ЛОР на сегодня', 'Стоматолог рядом с Горьковской', 'Гинеколог на Новой, завтра', 'Болит колено'];
</script>

{#snippet seg(p: string, id: string, title: string, items: [string, string][], isOn: (v: string) => boolean, pick: (v: string) => void)}
  <div class="dk-group">
    <span class="dk-label" id={`${p}-${id}`}>{title}</span>
    <div class="dk-pills" role="group" aria-labelledby={`${p}-${id}`}>
      {#each items as [v, l]}<button type="button" aria-pressed={isOn(v)} onclick={() => pick(v)}>{l}</button>{/each}
    </div>
  </div>
{/snippet}

{#snippet panel(p: string)}
  {@render seg(p, 'who', 'Кому', [['all', 'Всем'], ['adults', 'Взрослым'], ['kids', 'Детям']], (v) => who === v, (v) => setManual('who', v as Who))}
  {@render seg(p, 'day', 'Свободный день', [['', 'Любой'], ...days.map((d) => [d, d] as [string, string])], (v) => day === v, (v) => setManual('day', v))}
  {@render seg(p, 'part', 'Удобное время', [['morning', 'Утром'], ['day', 'Днём'], ['evening', 'Вечером']], (v) => manual.part === v, (v) => toggle('part', v as Part))}
  <label class="dk-group">
    <span class="dk-label">Адрес</span>
    <select value={address} onchange={(e) => setManual('address', (e.currentTarget as HTMLSelectElement).value)}>
      <option value="">Любой</option>
      {#each addresses as a}<option value={a.id}>{a.title}</option>{/each}
    </select>
  </label>
  <label class="dk-group">
    <span class="dk-label">Направление</span>
    <select value={group} onchange={(e) => setManual('group', (e.currentTarget as HTMLSelectElement).value)}>
      <option value="">Любое</option>
      {#each groups as g}<option value={g.id}>{g.title}</option>{/each}
    </select>
  </label>
  {@render seg(p, 'gender', 'Врач', [['f', 'Женщина'], ['m', 'Мужчина']], (v) => manual.gender === v, (v) => toggle('gender', v as 'f' | 'm'))}
  {@render seg(p, 'exp', 'Опыт', [['5', 'от 5 лет'], ['10', 'от 10 лет'], ['20', 'от 20 лет']], (v) => manual.exp === Number(v), (v) => toggle('exp', Number(v)))}
  {@render seg(p, 'price', 'Первичный приём', [['free', 'Бесплатно'], ['2000', 'до 2 000 ₽'], ['3000', 'до 3 000 ₽']], (v) => manual.price === v, (v) => toggle('price', v as PriceF))}
  <fieldset class="dk-group dk-checks">
    <legend class="dk-label">Ещё</legend>
    <label><input type="checkbox" checked={!!manual.rated} onchange={() => toggle('rated', true)} /> Рейтинг 4,5 и выше</label>
    <label><input type="checkbox" checked={!!manual.degree} onchange={() => toggle('degree', true)} /> Кандидат или доктор наук</label>
  </fieldset>
  {#if filterCount}<button type="button" class="dk-reset" onclick={resetFilters}>Сбросить фильтры</button>{/if}
{/snippet}

<div class="dk">
  <div class="dk-ask">
    <label class="dk-ask__label" for="dk-phrase">
      <span class="c-orb c-orb--s" aria-hidden="true"><span class="c-orb__glow"></span><span class="c-orb__core"></span></span>
      <span>Кого ищем? Напишите своими словами</span>
    </label>
    <div class="dk-field">
      <textarea id="dk-phrase" rows="1" bind:value={phrase} oninput={onPhrase} onkeydown={(e) => e.key === 'Enter' && e.preventDefault()} placeholder="Например: детский ЛОР рядом с Горьковской, завтра" autocomplete="off" aria-describedby="dk-understood"></textarea>
      {#if phrase}<button type="button" class="dk-clear" onclick={() => { phrase = ''; onPhrase(); }} aria-label="Очистить фразу"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round" /></svg></button>{/if}
    </div>
    {#if !phrase}
      <div class="dk-examples"><span class="c-muted">Например:</span>{#each EXAMPLES as e}<button type="button" class="c-chip" onclick={() => example(e)}>{e}</button>{/each}</div>
    {/if}
    <div class="dk-understood" id="dk-understood">
      {#if chips.length}
        <span class="dk-understood__t">Ищу:</span>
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
      {:else}
        <span class="c-muted dk-understood__t">Разберу фразу на фильтры: кому, какой врач, адрес и день.</span>
      {/if}
    </div>
    <p class="c-honest">В макете фраза разбирается по правилам. На сайте — ИИ-помощник клиники.</p>
  </div>

  <div class="dk-rail-wrap">
    <ul class="dk-rail" class:is-open={railOpen} aria-label="Специальность">
      <li><button type="button" class="dk-spec" aria-pressed={!spec} onclick={() => setManual('spec', '')}>Все <span class="dk-spec__n">{railBase.length}</span></button></li>
      {#each rail as s, i (s.label)}
        <li class:is-extra={i >= RAIL_SHORT}><button type="button" class="dk-spec" aria-pressed={spec?.label === s.label} onclick={() => pickSpec(s.label)}>{s.label} <span class="dk-spec__n">{s.n}</span></button></li>
      {/each}
      {#if rail.length > RAIL_SHORT}
        <li class="dk-rail__more"><button type="button" class="dk-rail__toggle" aria-expanded={railOpen} onclick={() => (railOpen = !railOpen)}>{railOpen ? 'Свернуть' : `Ещё ${rail.length - RAIL_SHORT}`}</button></li>
      {/if}
    </ul>
  </div>

  <div class="dk-body">
    <aside class="dk-side" aria-label="Фильтры">
      <p class="dk-side__t">Фильтры{#if filterCount}<span class="dk-count">{filterCount}</span>{/if}</p>
      <div class="dk-panel">{@render panel('s')}</div>
    </aside>

    <div class="dk-results">
      <div class="dk-head">
        <div class="c-says dk-answer">
          <span class="c-orb c-orb--s" aria-hidden="true"><span class="c-orb__glow"></span><span class="c-orb__core"></span></span>
          <p class="c-bubble dk-answer__b" role="status" aria-live="polite">{summary}{#if filtered.length}{' '}Время в макете условное.{/if}</p>
        </div>
        <div class="dk-tools">
          <button type="button" class="dk-filterbtn" onclick={openFilters} aria-haspopup="dialog">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h4M12 17h8" stroke="currentColor" stroke-width="2" stroke-linecap="round" /><circle cx="16" cy="7" r="2.2" fill="none" stroke="currentColor" stroke-width="2" /><circle cx="10" cy="17" r="2.2" fill="none" stroke="currentColor" stroke-width="2" /></svg>
            Фильтры{#if filterCount}<span class="dk-count">{filterCount}</span>{/if}
          </button>
          <label class="dk-sort">
            <span class="dk-sort__l">Сначала</span>
            <select bind:value={sort} onchange={() => (shown = pageSize)}>
              {#each Object.entries(SORTS) as [k, s]}<option value={k}>{s.label.toLowerCase()}</option>{/each}
            </select>
          </label>
        </div>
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
          {#each visible as d (d.id)}
            <li class="dk-card">
              <article class="dk-ticket" aria-labelledby={`dk-n-${d.id}`}>
                <div class="dk-ticket__who">
                  <a class="dk-photo" href={d.href} tabindex="-1" aria-hidden="true">
                    {#if d.photo}<img src={d.photo} alt="" loading="lazy" width="360" height="450" />{:else}<span class="c-initials">{d.initials}</span>{/if}
                  </a>
                  <div class="dk-info">
                    {#if d.rating}
                      <a class="dk-rating" href={`${reviewsUrl}?doctor=${d.id}`}><span class="c-star" aria-hidden="true">★</span><b>{fmt(d.rating.avg)}</b><span class="c-sr"> из 5,</span><span class="dk-rating__c">{d.rating.count} {plural(d.rating.count, 'отзыв', 'отзыва', 'отзывов')}</span></a>
                    {/if}
                    <h3 class="dk-name" id={`dk-n-${d.id}`}><a href={d.href}>{d.name}</a></h3>
                    <p class="dk-role">{d.role}</p>
                    <ul class="dk-tags">
                      {#if d.since}<li>Опыт {years(d)} {plural(years(d), 'год', 'года', 'лет')}</li>{/if}
                      {#if d.degree}<li>{d.degree === 'dmn' ? 'Доктор наук' : 'Кандидат наук'}</li>{/if}
                      {#if d.kids}<li class="dk-tag--kids">Детский врач</li>{/if}
                      {#if d.addresses[0]}<li>{shortAddr(d.addresses[0])}{#if d.addresses.length > 1}{' '}+{d.addresses.length - 1}{/if}</li>{/if}
                    </ul>
                  </div>
                </div>
                <div class="dk-ticket__cut" aria-hidden="true"></div>
                <div class="dk-ticket__book">
                  <div class="dk-book-head">
                    <p class="dk-when">Ближайшее время: <b>{d.day.toLowerCase()}</b></p>
                    {#if d.price != null}<p class="dk-price">{#if d.price === 0}Консультация <b>бесплатно</b>{:else}Приём <b>{rub(d.price)}</b>{/if}</p>{/if}
                  </div>
                  <div class="dk-book-row">
                    <div class="dk-slots" role="group" aria-label={`Свободное время, ${d.day.toLowerCase()}`}>
                      {#each d.times as t}<a class="dk-time" href={slot(d, t)} aria-label={`${d.day}, ${t}: записаться к врачу ${d.name}`}>{t}</a>{/each}
                    </div>
                    <a class="c-btn c-btn--primary dk-cta" href={`${d.href}#booking`}>Записаться<span class="c-sr"> к врачу {d.name}</span></a>
                  </div>
                </div>
              </article>
            </li>
          {/each}
        </ul>
        {#if filtered.length > shown}
          <button type="button" class="c-btn c-btn--line dk-more" onclick={() => (shown += pageSize)}>Показать ещё {Math.min(pageSize, filtered.length - shown)} из {filtered.length - shown}</button>
        {/if}
      {/if}
    </div>
  </div>

  <dialog class="dk-sheet" bind:this={dlg} aria-labelledby="dk-sheet-t" onclick={(e) => e.target === dlg && closeFilters()}>
    <div class="dk-sheet__in">
      <div class="dk-sheet__head">
        <h2 id="dk-sheet-t" class="dk-sheet__t">Фильтры</h2>
        <button type="button" class="dk-clear dk-sheet__x" onclick={closeFilters} aria-label="Закрыть фильтры"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round" /></svg></button>
      </div>
      <div class="dk-panel dk-sheet__body">{@render panel('m')}</div>
      <div class="dk-sheet__foot">
        <button type="button" class="c-btn c-btn--primary" onclick={closeFilters}>{filtered.length ? `Показать ${filtered.length} ${plural(filtered.length, 'врача', 'врачей', 'врачей')}` : 'Никого не нашёл, вернуться'}</button>
      </div>
    </div>
  </dialog>
</div>

<style>
  .dk { display: grid; grid-template-columns: minmax(0, 1fr); gap: clamp(20px, 2.5vw, 32px); }
  .dk > * { min-width: 0; }
  .dk-ask { display: grid; gap: 14px; padding: clamp(18px, 2.5vw, 32px); border-radius: 36px; background: var(--c-surface); box-shadow: 0 40px 80px -60px rgba(0, 26, 139, 0.6); }
  .dk-ask__label { display: flex; align-items: center; gap: 12px; font-size: clamp(1.25rem, 1rem + 1vw, 1.75rem); font-weight: 600; letter-spacing: -0.02em; }
  .dk-field { position: relative; display: flex; align-items: center; border-radius: var(--c-r-field); background: var(--c-bg); box-shadow: inset 0 0 0 2px transparent; transition: box-shadow 0.2s ease; }
  .dk-field:focus-within { box-shadow: inset 0 0 0 2px var(--c-brand), 0 0 0 6px rgba(0, 26, 139, 0.1); }
  .dk-field textarea { flex: 1; min-width: 0; padding: 22px 60px 22px 24px; border: 0; background: transparent; resize: none; field-sizing: content; min-height: 1.3em; max-height: 6em; font-size: clamp(1.0625rem, 0.95rem + 0.5vw, 1.375rem); font-weight: 500; line-height: 1.3; }
  .dk-field textarea::placeholder { color: var(--c-muted); opacity: 1; }
  .dk-field textarea:focus-visible { outline: none; }
  .dk-clear { position: absolute; right: 10px; display: grid; place-items: center; width: 44px; height: 44px; border: 0; border-radius: 50%; background: var(--c-surface); cursor: pointer; }
  .dk-clear svg { width: 18px; height: 18px; }
  .dk-examples { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
  .dk-understood { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; min-height: 44px; }
  .dk-understood__t { font-weight: 600; }
  .dk-chips { list-style: none; display: flex; flex-wrap: wrap; gap: 8px; }
  .dk-chip { display: inline-flex; align-items: center; gap: 8px; min-height: 44px; padding: 0 12px 0 18px; border: 0; border-radius: 999px; background: var(--c-brand); color: #fff; font-weight: 600; cursor: pointer; transition: background-color 0.15s ease; }
  .dk-chip.is-manual { background: var(--c-ink); }
  .dk-chip:hover { background: var(--c-brand-hover); }
  .dk-chip svg { width: 18px; height: 18px; opacity: 0.85; }
  .dk-reset { justify-self: start; min-height: 44px; padding: 0 10px; border: 0; background: none; color: var(--c-brand); font-weight: 600; text-decoration: underline; text-underline-offset: 0.2em; cursor: pointer; }

  /* Specialty rail: the most common way people pick a doctor, so it gets its own row with live counts. */
  .dk-rail { list-style: none; display: flex; flex-wrap: wrap; gap: 8px; }
  .dk-rail:not(.is-open) > .is-extra { display: none; }
  .dk-spec { display: inline-flex; align-items: center; gap: 8px; min-height: 44px; padding: 0 8px 0 16px; border: 0; border-radius: 999px; background: var(--c-surface); color: var(--c-ink); font-weight: 600; font-size: 0.9375rem; cursor: pointer; white-space: nowrap; box-shadow: inset 0 0 0 1px var(--c-line); transition: background-color 0.15s ease, color 0.15s ease, box-shadow 0.15s ease; }
  .dk-spec:hover { box-shadow: inset 0 0 0 1.5px var(--c-brand); }
  .dk-spec__n { min-width: 28px; padding: 2px 8px; border-radius: 999px; background: var(--c-bg); color: var(--c-muted); font-size: 0.8125rem; font-weight: 700; text-align: center; font-variant-numeric: tabular-nums; }
  .dk-spec[aria-pressed='true'] { background: var(--c-brand); color: #fff; box-shadow: none; }
  .dk-spec[aria-pressed='true'] .dk-spec__n { background: rgba(255, 255, 255, 0.18); color: #fff; }
  .dk-rail__toggle { min-height: 44px; padding: 0 14px; border: 0; background: none; color: var(--c-brand); font-weight: 600; text-decoration: underline; text-underline-offset: 0.2em; cursor: pointer; }

  .dk-body { display: grid; grid-template-columns: 300px minmax(0, 1fr); gap: clamp(20px, 3vw, 40px); align-items: start; }
  .dk-side { position: sticky; top: calc(var(--c-header-h) + 20px); max-height: calc(100dvh - var(--c-header-h) - 40px); overflow-y: auto; overscroll-behavior: contain; padding: 20px 20px 16px; border-radius: var(--c-r-card); background: var(--c-surface); }
  .dk-side__t { display: flex; align-items: center; gap: 10px; margin: 0 0 14px; font-size: 1.125rem; font-weight: 600; }
  .dk-count { min-width: 24px; padding: 1px 8px; border-radius: 999px; background: var(--c-brand); color: #fff; font-size: 0.8125rem; font-weight: 700; text-align: center; }
  .dk-panel { display: grid; gap: 18px; }
  .dk-group { display: grid; gap: 8px; min-width: 0; margin: 0; padding: 0; border: 0; }
  .dk-label { padding: 0; font-size: 0.875rem; font-weight: 600; }
  .dk-group select { width: 100%; min-height: 44px; padding: 0 40px 0 14px; border: 0; border-radius: var(--c-r-s); background-color: var(--c-bg); appearance: none; font-size: 1rem; text-overflow: ellipsis;
    background-image: linear-gradient(45deg, transparent 50%, currentColor 50%), linear-gradient(135deg, currentColor 50%, transparent 50%); background-position: calc(100% - 20px) 50%, calc(100% - 14px) 50%; background-size: 6px 6px; background-repeat: no-repeat; }
  .dk-pills { display: grid; grid-template-columns: repeat(auto-fit, minmax(80px, 1fr)); gap: 6px; }
  .dk-pills button { min-height: 40px; padding: 0 8px; border: 0; border-radius: 999px; background: var(--c-bg); font-weight: 500; font-size: 0.875rem; cursor: pointer; white-space: nowrap; transition: background-color 0.15s ease, color 0.15s ease; }
  .dk-pills button:hover { background: var(--c-brand-soft); }
  .dk-pills button[aria-pressed='true'] { background: var(--c-brand); color: #fff; }
  .dk-checks label { display: flex; align-items: center; gap: 10px; min-height: 40px; font-size: 0.9375rem; cursor: pointer; }
  .dk-checks input { width: 22px; height: 22px; margin: 0; accent-color: var(--c-brand); }

  .dk-results { display: grid; grid-template-columns: minmax(0, 1fr); gap: 20px; min-width: 0; }
  .dk-results > *, .dk-body > * { min-width: 0; }
  .dk-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px 20px; }
  .dk-answer { justify-items: start; }
  .dk-answer__b { margin: 0; justify-self: start; font-size: 1.0625rem; font-weight: 500; }
  .dk-tools { display: flex; align-items: center; gap: 8px; }
  .dk-filterbtn { display: none; align-items: center; gap: 8px; min-height: 44px; padding: 0 16px; border: 0; border-radius: 999px; background: var(--c-surface); font-weight: 600; cursor: pointer; box-shadow: inset 0 0 0 1px var(--c-line); }
  .dk-filterbtn svg { width: 20px; height: 20px; }
  .dk-sort { display: flex; align-items: center; gap: 4px; min-height: 44px; padding: 0 4px 0 16px; border-radius: 999px; background: var(--c-surface); box-shadow: inset 0 0 0 1px var(--c-line); font-size: 0.9375rem; color: var(--c-muted); }
  .dk-sort select { min-height: 42px; padding: 0 34px 0 6px; border: 0; border-radius: 999px; background-color: transparent; appearance: none; font-size: 0.9375rem; font-weight: 600; color: var(--c-ink); cursor: pointer;
    background-image: linear-gradient(45deg, transparent 50%, currentColor 50%), linear-gradient(135deg, currentColor 50%, transparent 50%); background-position: calc(100% - 18px) 50%, calc(100% - 12px) 50%; background-size: 6px 6px; background-repeat: no-repeat; }

  /* The doctor «талон»: who on top, a tear line, then time and «Записаться» on the stub. */
  .dk-grid { list-style: none; display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 390px), 1fr)); gap: 16px; }
  .dk-card { container-type: inline-size; min-width: 0; }
  .dk-ticket { --cut: 24px; height: 100%; display: grid; grid-template-rows: 1fr auto auto; border-radius: 28px; background: var(--c-surface); overflow: hidden; box-shadow: 0 1px 0 var(--c-line), 0 24px 48px -40px rgba(16, 22, 63, 0.55); transition: box-shadow 0.2s ease, transform 0.2s var(--c-ease); }
  @media (hover: hover) and (prefers-reduced-motion: no-preference) {
    .dk-ticket:hover { transform: translateY(-2px); box-shadow: 0 1px 0 var(--c-line), 0 30px 60px -36px rgba(0, 26, 139, 0.45); }
  }
  .dk-ticket__who { display: grid; grid-template-columns: 112px minmax(0, 1fr); gap: 16px; padding: 16px 18px 18px 16px; align-items: start; }
  .dk-photo { position: relative; display: grid; place-items: center; aspect-ratio: 4 / 5; border-radius: 56px 56px 18px 18px; overflow: hidden; background: var(--c-brand-soft); }
  .dk-photo img { width: 100%; height: 100%; object-fit: cover; object-position: 50% 12%; }
  .dk-photo :global(.c-initials) { font-size: 1.5rem; }
  .dk-info { display: grid; gap: 6px; align-content: start; min-width: 0; padding-top: 2px; }
  .dk-rating { justify-self: start; display: inline-flex; align-items: center; gap: 6px; min-height: 28px; padding: 0 10px; border-radius: 999px; background: #fff4e8; color: var(--c-ink); font-size: 0.875rem; text-decoration: none; }
  .dk-rating .c-star { color: var(--c-accent); }
  .dk-rating__c { color: var(--c-muted); text-decoration: underline; text-underline-offset: 0.2em; }
  .dk-rating:hover .dk-rating__c { color: var(--c-ink); }
  .dk-name { font-size: 1.1875rem; line-height: 1.2; letter-spacing: -0.015em; }
  .dk-name a { color: var(--c-ink); text-decoration: none; }
  .dk-name a:hover { color: var(--c-brand); text-decoration: underline; text-underline-offset: 0.15em; }
  .dk-role { margin: 0; font-size: 0.9375rem; color: var(--c-muted); line-height: 1.35; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .dk-tags { list-style: none; display: flex; flex-wrap: wrap; gap: 6px; margin-top: 4px; }
  .dk-tags li { padding: 4px 10px; border-radius: 999px; background: var(--c-bg); font-size: 0.8125rem; font-weight: 500; white-space: nowrap; }
  .dk-tags .dk-tag--kids { background: #fff4e8; color: var(--c-accent-ink); }

  .dk-ticket__cut { position: relative; height: 0; margin-inline: 22px; border-top: 2px dashed var(--c-line); }
  .dk-ticket__cut::before, .dk-ticket__cut::after { content: ''; position: absolute; top: calc(var(--cut) / -2 - 1px); width: var(--cut); height: var(--cut); border-radius: 50%; background: var(--c-bg); }
  .dk-ticket__cut::before { left: calc(-22px - var(--cut) / 2); }
  .dk-ticket__cut::after { right: calc(-22px - var(--cut) / 2); }

  .dk-ticket__book { display: grid; gap: 10px; padding: 14px 16px 16px; background: linear-gradient(180deg, var(--c-surface), color-mix(in srgb, var(--c-brand-soft) 45%, var(--c-surface))); }
  .dk-book-head { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 2px 12px; font-size: 0.875rem; }
  .dk-book-head p { margin: 0; }
  .dk-when { color: var(--c-muted); }
  .dk-when b { color: var(--c-ink); }
  .dk-price b { white-space: nowrap; }
  .dk-book-row { display: flex; align-items: center; gap: 8px; }
  .dk-slots { flex: 1; display: flex; gap: 6px; min-width: 0; }
  .dk-time { flex: 1 1 0; display: inline-grid; place-items: center; min-height: 44px; min-width: 0; border-radius: 14px; background: var(--c-surface); box-shadow: inset 0 0 0 1.5px var(--c-brand-soft-2); color: var(--c-brand); font-weight: 600; font-variant-numeric: tabular-nums; text-decoration: none; transition: background-color 0.15s ease, color 0.15s ease, box-shadow 0.15s ease; }
  .dk-time:hover { background: var(--c-brand); color: #fff; box-shadow: none; }
  .dk-time:focus-visible, .dk-cta:focus-visible { outline: 3px solid var(--c-focus); outline-offset: 2px; }
  .dk-cta { flex: none; min-height: 44px; padding-inline: 20px; }
  @container (max-width: 400px) {
    .dk-ticket__who { grid-template-columns: 92px minmax(0, 1fr); gap: 14px; padding: 14px 14px 16px; }
    .dk-photo { border-radius: 46px 46px 16px 16px; }
    .dk-name { font-size: 1.0625rem; }
    .dk-book-row { flex-wrap: wrap; }
    .dk-cta { flex: 1 1 100%; }
  }

  .dk-more { justify-self: center; }
  .dk-empty { display: grid; gap: 12px; padding: 24px; border-radius: var(--c-r-card); background: var(--c-surface); }
  .dk-empty p { margin: 0; }
  .dk-empty ul { list-style: none; display: flex; flex-wrap: wrap; gap: 8px; }

  /* Filters as a sheet on tablets and phones. */
  .dk-sheet { width: min(560px, 100%); max-width: 100%; max-height: min(88dvh, 900px); margin: auto auto 0; padding: 0; border: 0; border-radius: 28px 28px 0 0; background: var(--c-surface); color: var(--c-ink); }
  .dk-sheet::backdrop { background: rgba(16, 22, 63, 0.45); }
  .dk-sheet__in { display: grid; grid-template-rows: auto minmax(0, 1fr) auto; max-height: min(88dvh, 900px); }
  .dk-sheet__head { position: relative; display: flex; align-items: center; min-height: 64px; padding: 8px 20px; border-bottom: 1px solid var(--c-line); }
  .dk-sheet__t { font-size: 1.25rem; }
  .dk-sheet__x { top: 10px; background: var(--c-bg); }
  .dk-sheet__body { overflow-y: auto; overscroll-behavior: contain; padding: 18px 20px 24px; }
  .dk-sheet__foot { padding: 12px 20px calc(12px + env(safe-area-inset-bottom)); border-top: 1px solid var(--c-line); }
  .dk-sheet__foot .c-btn { width: 100%; }
  @media (prefers-reduced-motion: no-preference) {
    .dk-sheet[open] { animation: dk-up 0.32s var(--c-ease); }
  }
  @keyframes dk-up { from { transform: translateY(24px); opacity: 0; } }

  @media (max-width: 1023px) {
    .dk-body { grid-template-columns: minmax(0, 1fr); }
    .dk-side { display: none; }
    .dk-filterbtn { display: inline-flex; }
  }
  @media (max-width: 640px) {
    .dk-ask { border-radius: 28px; padding: 16px; }
    .dk-ask__label { font-size: 1.1875rem; }
    .dk-field textarea { padding: 16px 52px 16px 16px; }
    .dk-answer { grid-template-columns: minmax(0, 1fr); }
    .dk-answer :global(.c-orb) { display: none; }
    .dk-head { align-items: stretch; }
    .dk-tools { width: 100%; }
    .dk-filterbtn { flex: none; }
    .dk-sort { flex: 1; min-width: 0; }
    .dk-sort select { flex: 1; min-width: 0; text-overflow: ellipsis; }
    /* The rail becomes one swipeable row with every specialty. */
    .dk-rail-wrap { margin-inline: calc(var(--c-gutter) * -1); }
    .dk-rail { flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; padding-inline: var(--c-gutter); scroll-padding-inline: var(--c-gutter); }
    .dk-rail::-webkit-scrollbar { display: none; }
    .dk-rail > .is-extra { display: list-item !important; }
    .dk-rail__more { display: none; }
    .dk-rail > li { flex: none; }
  }
  @media (max-width: 400px) {
    .dk-sort { padding-left: 4px; }
    .dk-sort__l { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
  }
</style>
