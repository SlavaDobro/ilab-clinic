<script lang="ts">
  // Catalogue: one assistant line understands a phrase ("детский ЛОР рядом с Горьковской, завтра")
  // and turns it into filters. On screen the filter is one sentence («Нужен … для …, в клинике …, …»): every blank opens a tray of choices below it.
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
  // The open blank: which choice is shown, and under which line of the card (sentence, «Уточнить» or the sort).
  type TrayKey = 'spec' | 'who' | 'address' | 'day' | 'sort' | 'part' | 'gender' | 'exp' | 'price';
  type At = 'say' | 'more' | 'foot';
  let tray = $state<TrayKey | null>(null);
  let trayAt = $state<At>('say');
  let trayEl: HTMLElement | undefined = $state();
  let askEl: HTMLElement | undefined = $state();
  let trayFrom: HTMLElement | null = null;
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
  async function toggleTray(k: TrayKey, at: At, from: HTMLElement) {
    if (tray === k && trayAt === at) { closeTray(); return; }
    tray = k; trayAt = at; trayFrom = from; specQ = '';
    await tick();
    // Keyboard and mouse users land in the specialty search; on a phone the keyboard stays closed until asked for.
    const sel = (matchMedia('(hover: hover)').matches ? 'input, ' : '') + '.dk-opt[aria-pressed="true"], .dk-opt:not(:disabled)';
    trayEl?.querySelector<HTMLElement>(sel)?.focus({ preventScroll: true });
  }
  async function closeTray(focus = false) {
    const k = tray; tray = null; specQ = '';
    if (!focus) return;
    await tick();
    // The «Уточнить» chip that opened it may have turned into a part of the sentence by now.
    (trayFrom?.isConnected ? trayFrom : askEl?.querySelector<HTMLElement>(`.dk-say [data-k="${k}"]`))?.focus();
  }
  function setExtra(k: 'part' | 'gender' | 'exp' | 'price' | 'rated' | 'degree', v: unknown) {
    const m = { ...manual } as Record<string, unknown>;
    if (v === undefined) delete m[k]; else m[k] = v;
    manual = m as Manual; shown = pageSize;
  }
  function pick(v: string) {
    const k = tray;
    if (k === 'spec') setManual('spec', v);
    else if (k === 'who') setManual('who', v as Who);
    else if (k === 'address' || k === 'day') setManual(k, v);
    else if (k === 'sort') { sort = v as Sort; shown = pageSize; }
    else if (k) setExtra(k, v === '' ? undefined : k === 'exp' ? Number(v) : v);
    closeTray(true);
  }

  // Words for the sentence.
  const lc = (s: string) => (/^[А-ЯЁ][а-яё]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s);
  const WHO_O: Record<Who, string> = { all: 'Для взрослых и детей', adults: 'Для взрослого', kids: 'Для ребёнка' };
  const WHO_T: Record<Who, string> = { all: 'для взрослых и детей', adults: 'для взрослого', kids: 'для ребёнка' };
  let dayText = $derived(!day ? 'в любой день' : day === 'Сегодня' ? 'сегодня' : day === 'Завтра' ? 'завтра' : 'на ' + day.toLowerCase());
  const TRAY_T: Record<TrayKey, string> = { spec: 'Специальность', who: 'Кому нужен приём', address: 'Клиника', day: 'День приёма', sort: 'Что показать сначала', part: 'Удобное время', gender: 'Врач', exp: 'Опыт врача', price: 'Первичный приём' };

  // Every choice says how many doctors it leaves, counted with the rest of the sentence.
  type Opt = { v: string; l: string; on: boolean; n?: number };
  const cnt = (p: Partial<F>) => apply({ ...current, ...p }).length;
  let trayOpts = $derived.by<Opt[]>(() => {
    switch (tray) {
      case 'who': return (['all', 'adults', 'kids'] as Who[]).map((v) => ({ v, l: WHO_O[v], on: who === v, n: cnt({ who: v }) }));
      case 'address': return [{ v: '', l: 'Любая клиника', on: !address, n: cnt({ address: '' }) }, ...addresses.map((a) => ({ v: a.id, l: a.title, on: address === a.id, n: cnt({ address: a.id }) }))];
      case 'day': return [{ v: '', l: 'Любой день', on: !day, n: cnt({ day: '' }) }, ...days.map((d) => ({ v: d, l: d, on: day === d, n: cnt({ day: d }) }))];
      case 'part': return [{ v: '', l: 'Любое время', on: !manual.part, n: cnt({ part: undefined }) }, ...(['morning', 'day', 'evening'] as Part[]).map((p) => ({ v: p, l: PART[p], on: manual.part === p, n: cnt({ part: p }) }))];
      case 'gender': return [{ v: '', l: 'Не важно', on: !manual.gender, n: cnt({ gender: undefined }) }, { v: 'f', l: 'Женщина', on: manual.gender === 'f', n: cnt({ gender: 'f' }) }, { v: 'm', l: 'Мужчина', on: manual.gender === 'm', n: cnt({ gender: 'm' }) }];
      case 'exp': return [{ v: '', l: 'Любой опыт', on: !manual.exp, n: cnt({ exp: undefined }) }, ...[5, 10, 20].map((y) => ({ v: String(y), l: `От ${y} лет`, on: manual.exp === y, n: cnt({ exp: y }) }))];
      case 'price': return [{ v: '', l: 'Любая цена', on: !manual.price, n: cnt({ price: undefined }) }, ...(['free', '2000', '3000'] as PriceF[]).map((p) => ({ v: p, l: PRICE[p], on: manual.price === p, n: cnt({ price: p }) }))];
      case 'sort': return (Object.entries(SORTS) as [Sort, { label: string }][]).map(([v, o]) => ({ v, l: o.label, on: sort === v }));
      default: return [];
    }
  });

  // Extra conditions join the sentence after the day; «Уточнить» offers the ones not used yet.
  type ClKey = 'part' | 'gender' | 'exp' | 'price' | 'rated' | 'degree' | 'group';
  type Cl = { k: ClKey; t: string; l: string; tray?: TrayKey };
  let clauses = $derived.by(() => {
    const c: Cl[] = [];
    if (manual.part) c.push({ k: 'part', tray: 'part', l: 'Время', t: PART[manual.part].toLowerCase() });
    if (manual.gender) c.push({ k: 'gender', tray: 'gender', l: 'Врач', t: manual.gender === 'f' ? 'врач-женщина' : 'врач-мужчина' });
    if (manual.exp) c.push({ k: 'exp', tray: 'exp', l: 'Опыт', t: `с опытом от ${manual.exp} лет` });
    if (manual.price) c.push({ k: 'price', tray: 'price', l: 'Приём', t: manual.price === 'free' ? 'с бесплатной консультацией' : `приём до ${manual.price === '2000' ? '2 000' : '3 000'} ₽` });
    if (manual.rated) c.push({ k: 'rated', l: 'Рейтинг', t: 'с рейтингом от 4,5' });
    if (manual.degree) c.push({ k: 'degree', l: 'Степень', t: 'кандидат или доктор наук' });
    if (group) c.push({ k: 'group', l: 'Направление', t: `направление «${groupTitle(group)}»` });
    return c;
  });
  const ADDS: { k: ClKey; l: string; tray?: TrayKey }[] = [
    { k: 'part', tray: 'part', l: 'время дня' }, { k: 'gender', tray: 'gender', l: 'врач: мужчина или женщина' }, { k: 'exp', tray: 'exp', l: 'опыт' },
    { k: 'price', tray: 'price', l: 'цена приёма' }, { k: 'rated', l: 'рейтинг 4,5+' }, { k: 'degree', l: 'кандидат наук' },
  ];
  let addable = $derived(ADDS.filter((a) => !clauses.some((c) => c.k === a.k)));
  function dropClause(k: ClKey) { if (k === 'group') setManual('group', ''); else setExtra(k, undefined); }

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
  function resetAll() { phrase = ''; manual = {}; sort = 'soon'; tray = null; shown = pageSize; prevParsed = { frags: {} }; }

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
    const away = (e: PointerEvent) => { if (tray && askEl && !askEl.contains(e.target as Node)) closeTray(); };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  });
</script>

{#snippet chev()}<svg class="dk-tok__chev" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" /></svg>{/snippet}
{#snippet xIcon()}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7 7 17" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" /></svg>{/snippet}

<!-- A blank in the sentence: dashed while empty, a solid orange line once filled in.
     It is a span with role=button, not a <button>: a real button is always an unbreakable box, and the sentence has to wrap like text on a phone.
     The last word stays glued to the chevron. -->
{#snippet tok(k: TrayKey, at: At, text: string, set: boolean, label: string)}{@const cut = text.lastIndexOf(' ')}<span class="dk-tok" class:is-set={set} role="button" tabindex="0" data-k={k} aria-expanded={tray === k && trayAt === at} aria-controls="dk-tray" aria-label={`${label}: ${text}`}
  onclick={(e) => toggleTray(k, at, e.currentTarget)}
  onkeydown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleTray(k, at, e.currentTarget); } }}>{text.slice(0, cut + 1)}<span class="dk-tok__end">{text.slice(cut + 1)}{@render chev()}</span></span>{/snippet}

{#snippet trayView()}
  <div class="dk-tray" id="dk-tray" role="group" aria-label={TRAY_T[tray!]} bind:this={trayEl} transition:slide={{ duration: reduce ? 0 : 240, easing: cubicOut }}>
    <div class="dk-tray__head">
      <p class="dk-tray__t">{TRAY_T[tray!]}</p>
      <button type="button" class="dk-tray__x" onclick={() => closeTray(true)} aria-label="Закрыть выбор">{@render xIcon()}</button>
    </div>
    {#if tray === 'spec'}
      <input class="dk-tray__q" type="search" bind:value={specQ} placeholder="Найти специальность" aria-label="Найти специальность" autocomplete="off" />
      <ul class="dk-tray__specs">
        <li class="dk-tray__any"><button type="button" class="dk-opt" aria-pressed={!spec} onclick={() => pick('')}><span>Любой специалист</span><span class="dk-opt__n">{railBase.length}</span></button></li>
        {#each specList as s (s.label)}
          <li><button type="button" class="dk-opt" aria-pressed={spec?.label === s.label} onclick={() => pick(s.label)}><span>{s.label}</span><span class="dk-opt__n">{s.n}</span></button></li>
        {:else}
          <li class="dk-tray__none">Такой специальности нет. Опишите жалобу Лаби в углу экрана, она подскажет врача.</li>
        {/each}
      </ul>
    {:else}
      <ul class="dk-tray__opts">
        {#each trayOpts as o (o.v)}
          <li><button type="button" class="dk-opt" aria-pressed={o.on} disabled={o.n === 0 && !o.on} onclick={() => pick(o.v)}><span>{o.l}</span>{#if o.n !== undefined}<span class="dk-opt__n">{o.n}</span>{/if}</button></li>
        {/each}
      </ul>
    {/if}
  </div>
{/snippet}

<svelte:window onkeydown={(e) => { if (e.key === 'Escape' && tray) { e.stopImmediatePropagation(); closeTray(true); } }} />

<div class="dk">
  <!-- The whole filter is one sentence the patient would say at the reception desk; every blank opens its own choices. -->
  <div class="dk-ask" role="group" aria-label="Подбор врача" bind:this={askEl}>
    <p class="dk-say">
      Нужен {@render tok('spec', 'say', spec ? lc(spec.label) : 'любой специалист', !!spec, 'Специальность')}
      {@render tok('who', 'say', WHO_T[who], who !== 'all', 'Кому')}, в клинике {@render tok('address', 'say', address ? addrTitle(address) : 'любой', !!address, 'Клиника')}, {@render tok('day', 'say', dayText, !!day, 'День приёма')}{#each clauses as c (c.k)}<span class="dk-cl" in:fly={{ x: -8, duration: reduce ? 0 : 220, easing: cubicOut }}>, <span class="dk-cl__in">{#if c.tray}{@render tok(c.tray, 'say', c.t, true, c.l)}{:else}<span class="dk-tok is-set is-flat">{c.t}</span>{/if}<button type="button" class="dk-x" onclick={() => dropClause(c.k)} aria-label={`Убрать условие «${c.t}»`}>{@render xIcon()}</button></span></span>{/each}.
    </p>
    {#if tray && trayAt === 'say'}{@render trayView()}{/if}

    {#if addable.length}
      <div class="dk-addrow">
        <span class="dk-addrow__t" id="dk-add-t">Уточнить</span>
        <ul class="dk-adds" aria-labelledby="dk-add-t">
          {#each addable as a (a.k)}
            <li><button type="button" class="dk-add" aria-expanded={a.tray ? tray === a.tray && trayAt === 'more' : undefined} aria-controls={a.tray ? 'dk-tray' : undefined}
              onclick={(e) => (a.tray ? toggleTray(a.tray, 'more', e.currentTarget) : toggle(a.k as 'rated' | 'degree', true))}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" /></svg>{a.l}
            </button></li>
          {/each}
        </ul>
      </div>
      {#if tray && trayAt === 'more'}{@render trayView()}{/if}
    {/if}

    <div class="dk-foot">
      <!-- Name search. It still understands «детский ЛОР завтра» and fills the sentence above. -->
      <div class="dk-field">
        <svg class="dk-field__icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" stroke-width="2" /><path d="m16 16 4 4" stroke="currentColor" stroke-width="2" stroke-linecap="round" /></svg>
        <label class="c-sr" for="dk-phrase">Фамилия врача или специальность</label>
        <input id="dk-phrase" type="search" bind:value={phrase} oninput={onPhrase} onkeydown={(e) => e.key === 'Enter' && e.preventDefault()} placeholder="Фамилия врача или специальность" autocomplete="off" enterkeyhint="search" />
        {#if phrase}<button type="button" class="dk-clear" onclick={() => { phrase = ''; onPhrase(); }} aria-label="Очистить поиск">{@render xIcon()}</button>{/if}
      </div>
      <p class="dk-sortline">Сначала {@render tok('sort', 'foot', SORTS[sort].label.toLowerCase(), sort !== 'soon', 'Порядок')}</p>
      {#if chips.length || sort !== 'soon'}<button type="button" class="dk-reset" onclick={resetAll}>Сбросить всё</button>{/if}
    </div>
    {#if tray && trayAt === 'foot'}{@render trayView()}{/if}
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

  /* ---------- the filter: one sentence, like a referral form filled in at the desk ---------- */
  .dk-ask { display: grid; gap: 20px; padding: clamp(22px, 3vw, 40px) clamp(18px, 3.2vw, 44px) clamp(16px, 2vw, 24px); border-radius: 32px; background: var(--c-surface); box-shadow: 0 40px 80px -60px rgba(0, 26, 139, 0.6); }
  .dk-ask > * { min-width: 0; }
  .dk-say { margin: 0; font-size: clamp(1.375rem, 0.95rem + 1.5vw, 2.25rem); font-weight: 500; line-height: 1.55; letter-spacing: -0.018em; color: var(--c-ink); text-wrap: pretty; }

  /* A blank: dashed while empty, solid orange once it is filled in, solid blue while its choices are open. */
  .dk-tok { padding: 0.02em 0.06em; border-radius: 0.25em; color: var(--c-brand); font-weight: 700; cursor: pointer; -webkit-tap-highlight-color: transparent;
    text-decoration: underline dashed color-mix(in srgb, var(--c-brand) 45%, transparent); text-decoration-thickness: 2px; text-underline-offset: 0.24em; text-decoration-skip-ink: none;
    -webkit-box-decoration-break: clone; box-decoration-break: clone; transition: background-color 0.2s ease, color 0.2s ease, text-decoration-color 0.2s ease; }
  .dk-tok__end { white-space: nowrap; }
  .dk-tok__chev { display: inline-block; width: 0.55em; height: 0.55em; margin-left: 0.12em; vertical-align: 0.1em; opacity: 0.65; transition: transform 0.25s var(--c-ease); }
  .dk-tok:hover { background: var(--c-brand-soft); text-decoration-color: var(--c-brand); }
  .dk-tok.is-set { text-decoration-style: solid; text-decoration-color: var(--c-accent); }
  .dk-tok[aria-expanded='true'] { background: var(--c-brand); color: #fff; text-decoration-color: transparent; }
  .dk-tok[aria-expanded='true'] .dk-tok__chev { transform: rotate(180deg); opacity: 1; }
  .dk-tok:focus-visible { outline: 3px solid var(--c-focus); outline-offset: 2px; }
  .dk-tok.is-flat { cursor: default; }
  .dk-tok.is-flat:hover { background: transparent; text-decoration-color: var(--c-accent); }
  /* Remove a condition: a small round button right after it; the hit area is larger than the circle. */
  .dk-x { position: relative; display: inline-grid; place-items: center; width: 0.9em; height: 0.9em; margin-left: 0.2em; padding: 0; border: 0; border-radius: 50%; background: var(--c-bg); color: var(--c-muted); vertical-align: 0.05em; cursor: pointer; transition: background-color 0.15s ease, color 0.15s ease; }
  .dk-x::before { content: ''; position: absolute; inset: -10px; }
  .dk-x svg { width: 62%; height: 62%; }
  .dk-x:hover { background: var(--c-accent); color: #fff; }
  .dk-x:focus-visible { outline: 3px solid var(--c-focus); outline-offset: 2px; }

  /* The tray: choices for the open blank, right under the line it belongs to. */
  .dk-tray { display: grid; gap: 12px; padding: 14px 16px 16px; border-radius: 24px; background: var(--c-bg); }
  .dk-tray__head { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
  .dk-tray__t { margin: 0; font-size: 0.875rem; font-weight: 600; color: var(--c-muted); }
  .dk-tray__x { display: grid; place-items: center; width: 36px; height: 36px; margin: -4px -6px -4px 0; padding: 0; border: 0; border-radius: 50%; background: var(--c-surface); color: var(--c-ink); cursor: pointer; }
  .dk-tray__x svg { width: 16px; height: 16px; }
  .dk-tray__x:focus-visible { outline: 2px solid var(--c-focus); outline-offset: 2px; }
  .dk-tray__q { min-height: 48px; padding: 0 18px; border: 0; border-radius: 16px; background: var(--c-surface); font: inherit; font-size: 1rem; appearance: none; }
  .dk-tray__q:focus-visible { outline: 2px solid var(--c-brand); outline-offset: 0; }
  .dk-tray__opts { list-style: none; display: flex; flex-wrap: wrap; gap: 8px; }
  .dk-tray__specs { list-style: none; display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 200px), 1fr)); gap: 4px 8px; max-height: min(46dvh, 380px); overflow-y: auto; overscroll-behavior: contain; }
  .dk-tray__any { grid-column: 1 / -1; }
  .dk-tray__any .dk-opt { justify-content: flex-start; }
  .dk-tray__none { grid-column: 1 / -1; padding: 8px 4px; color: var(--c-muted); }
  .dk-opt { display: flex; align-items: center; justify-content: space-between; gap: 12px; width: 100%; min-height: 44px; padding: 0 12px 0 16px; border: 0; border-radius: 14px; background: var(--c-surface); color: var(--c-ink); font: inherit; font-size: 0.9375rem; font-weight: 500; text-align: left; cursor: pointer; transition: background-color 0.15s ease, color 0.15s ease, box-shadow 0.15s ease; }
  .dk-tray__opts .dk-opt { width: auto; border-radius: 999px; padding: 0 14px 0 18px; }
  .dk-opt:hover:not(:disabled) { box-shadow: inset 0 0 0 1.5px var(--c-brand); }
  .dk-opt:focus-visible { outline: 2px solid var(--c-focus); outline-offset: 2px; }
  .dk-opt[aria-pressed='true'] { background: var(--c-brand); color: #fff; font-weight: 600; }
  .dk-opt:disabled { opacity: 0.45; cursor: default; }
  .dk-opt__n { flex: none; min-width: 2ch; color: var(--c-muted); font-size: 0.8125rem; font-weight: 700; text-align: right; font-variant-numeric: tabular-nums; }
  .dk-opt[aria-pressed='true'] .dk-opt__n { color: rgba(255, 255, 255, 0.8); }

  /* «Уточнить»: conditions not used yet, as dashed «+» blanks; a chosen one moves into the sentence. */
  .dk-addrow { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 14px; }
  .dk-addrow__t { font-size: 0.9375rem; font-weight: 600; color: var(--c-muted); }
  .dk-adds { list-style: none; display: flex; flex-wrap: wrap; gap: 8px; }
  .dk-adds > li { flex: none; }
  .dk-add { display: inline-flex; align-items: center; gap: 6px; min-height: 40px; padding: 0 16px 0 12px; border: 1.5px dashed var(--c-line-strong); border-radius: 999px; background: none; color: var(--c-ink); font: inherit; font-size: 0.9375rem; font-weight: 500; white-space: nowrap; cursor: pointer; transition: border-color 0.15s ease, background-color 0.15s ease, color 0.15s ease; }
  .dk-add svg { width: 16px; height: 16px; flex: none; color: var(--c-accent); }
  .dk-add:hover, .dk-add[aria-expanded='true'] { border-style: solid; border-color: var(--c-brand); background: var(--c-brand-soft); color: var(--c-brand); }
  .dk-add:focus-visible { outline: 2px solid var(--c-focus); outline-offset: 2px; }

  /* Bottom line: search by surname, sort order, reset. */
  .dk-foot { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 22px; padding-top: 18px; border-top: 1px solid var(--c-line); }
  .dk-field { position: relative; display: flex; align-items: center; flex: 1 1 300px; min-width: 0; max-width: 440px; border-radius: var(--c-r-field); background: var(--c-bg); box-shadow: inset 0 0 0 2px transparent; transition: box-shadow 0.2s ease; }
  .dk-field:focus-within { box-shadow: inset 0 0 0 2px var(--c-brand), 0 0 0 6px rgba(0, 26, 139, 0.1); }
  .dk-field__icon { position: absolute; left: 18px; width: 20px; height: 20px; color: var(--c-muted); pointer-events: none; }
  .dk-field input { flex: 1; min-width: 0; min-height: 50px; padding: 0 52px 0 48px; border: 0; background: transparent; font: inherit; font-size: 1rem; font-weight: 500; appearance: none; }
  .dk-field input::-webkit-search-cancel-button { display: none; }
  .dk-field input::placeholder { color: var(--c-muted); opacity: 1; }
  .dk-field input:focus-visible { outline: none; }
  .dk-clear { position: absolute; right: 6px; display: grid; place-items: center; width: 40px; height: 40px; border: 0; border-radius: 50%; background: var(--c-surface); cursor: pointer; }
  .dk-clear svg { width: 16px; height: 16px; }
  .dk-sortline { margin: 0 0 0 auto; font-size: 1rem; font-weight: 500; color: var(--c-muted); }
  .dk-reset { min-height: 44px; padding: 0 4px; border: 0; background: none; color: var(--c-brand); font: inherit; font-weight: 600; text-decoration: underline; text-underline-offset: 0.2em; cursor: pointer; }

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

  @media (prefers-reduced-motion: reduce) { .dk-tok, .dk-tok__chev { transition: none; } }

  @media (max-width: 640px) {
    .dk-ask { gap: 16px; padding: 20px 16px 16px; border-radius: 28px; }
    .dk-say { line-height: 1.6; }
    .dk-tray { padding: 12px; border-radius: 20px; }
    .dk-tray__specs { grid-template-columns: repeat(auto-fill, minmax(min(100%, 150px), 1fr)); max-height: 44dvh; }
    .dk-tray__specs .dk-opt { padding: 0 10px 0 12px; font-size: 0.875rem; }
    /* «Уточнить» scrolls sideways in one line instead of taking four. */
    .dk-addrow { flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; margin-inline: -16px; padding-inline: 16px 40px; mask-image: linear-gradient(to right, #000 calc(100% - 40px), transparent); }
    .dk-addrow::-webkit-scrollbar { display: none; }
    .dk-addrow__t { flex: none; }
    .dk-adds { flex-wrap: nowrap; }
    .dk-foot { gap: 6px 12px; padding-top: 14px; }
    .dk-field { flex-basis: 100%; max-width: none; }
    .dk-sortline { margin: 0; font-size: 0.9375rem; }
    .dk-reset { margin-left: auto; }
    .dk-grid { grid-template-columns: 1fr 1fr; gap: 14px 10px; }
    .dk-tile { grid-column: 1 / -1; padding: 20px 18px 56px; }
    .dk-tile__t { font-size: 1.25rem; }
  }
  @media (max-width: 359px) { .dk-grid { grid-template-columns: 1fr; } }
</style>
