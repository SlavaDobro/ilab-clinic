<script lang="ts">
  // Direction C catalogue: one assistant line understands a phrase ("детский ЛОР рядом с Горьковской, завтра")
  // and turns it into filters shown as removable chips. Classic filters stay next to it and share the same state.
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
  type Parsed = { who?: Who; spec?: { stems: string[]; label: string }; group?: string; address?: string; day?: string; text?: string; frags: Record<string, RegExp> };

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
  const STOP = new Set(['и', 'с', 'у', 'в', 'к', 'ко', 'на', 'для', 'мне', 'нам', 'нужен', 'нужна', 'нужно', 'врач', 'врача', 'врачи', 'доктор', 'доктора', 'хочу', 'записаться', 'запись', 'ищу', 'ищем', 'кого', 'или', 'пожалуйста', 'прием', 'приём', 'рядом', 'возле', 'около', 'время', 'свободное', 'есть', 'по', 'к', 'ко', 'который', 'которая', 'что', 'кто']);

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

  let phrase = $state('');
  let manual = $state<{ who?: Who; group?: string; address?: string; day?: string }>({});
  let shown = $state(pageSize);
  let reduce = $state(false);
  let filtersOpen = $state(true);
  let manualCount = $derived([who !== 'all', group, address, day].filter(Boolean).length);
  let parsed = $derived(parse(phrase));

  let who = $derived<Who>(manual.who ?? parsed.who ?? 'all');
  let group = $derived(manual.group ?? parsed.group ?? '');
  let address = $derived(manual.address ?? parsed.address ?? '');
  let day = $derived(manual.day ?? parsed.day ?? '');

  type F = { who: Who; group: string; address: string; day: string; spec?: Parsed['spec']; text?: string };
  function apply(f: F) {
    const words = f.text ? f.text.split(' ') : [];
    return doctors.filter((d) => {
      if (f.who === 'kids' && !d.kids) return false;
      if (f.who === 'adults' && d.kids && !d.groups.some((g) => g !== 'detyam')) return false;
      if (f.group && !d.groups.includes(f.group)) return false;
      if (f.address && !d.addresses.includes(f.address)) return false;
      if (f.day && d.day !== f.day) return false;
      const role = norm(d.role);
      if (f.spec && !f.spec.stems.some((s) => role.includes(s))) return false;
      if (words.length) { const hay = norm(d.name + ' ' + d.role); if (!words.every((w) => hay.includes(w.length > 4 ? w.slice(0, -1) : w))) return false; }
      return true;
    });
  }
  let current = $derived<F>({ who, group, address, day, spec: parsed.spec, text: parsed.text });
  // The assistant puts the earliest free time first; doctors with a photo go ahead of those without.
  const when = (d: CDoc) => days.indexOf(d.day) * 10000 + Number((d.times[0] ?? '23:59').replace(':', '')) + (d.photo ? 0 : 5000);
  let filtered = $derived(apply(current).toSorted((x, y) => when(x) - when(y)));
  let visible = $derived(filtered.slice(0, shown));

  const addrTitle = (id: string) => addresses.find((a) => a.id === id)?.title ?? id;
  const groupTitle = (id: string) => groups.find((g) => g.id === id)?.title ?? id;
  type Chip = { key: 'who' | 'group' | 'address' | 'day' | 'spec' | 'text'; label: string; from: 'parsed' | 'manual' };
  let chips = $derived.by(() => {
    const c: Chip[] = [];
    const src = (k: keyof typeof manual) => (manual[k] !== undefined ? 'manual' : 'parsed') as Chip['from'];
    if (parsed.spec) c.push({ key: 'spec', label: parsed.spec.label, from: 'parsed' });
    if (who !== 'all') c.push({ key: 'who', label: who === 'kids' ? 'Детям' : 'Взрослым', from: src('who') });
    if (group) c.push({ key: 'group', label: groupTitle(group), from: src('group') });
    if (address) c.push({ key: 'address', label: addrTitle(address), from: src('address') });
    if (day) c.push({ key: 'day', label: day, from: src('day') });
    if (parsed.text) c.push({ key: 'text', label: `«${parsed.text}» в имени или специальности`, from: 'parsed' });
    return c;
  });
  // If nothing is found, the assistant suggests which condition (or pair of conditions) to drop.
  function without(f: F, ch: Chip): F {
    const g = { ...f };
    if (ch.key === 'who') g.who = 'all'; else if (ch.key === 'spec') g.spec = undefined; else if (ch.key === 'text') g.text = undefined; else g[ch.key] = '';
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
  function dropAll(list: Chip[]) {
    // Remove the later chip first so the phrase fragments stay valid.
    for (const ch of list) removeChip(chips.find((c) => c.key === ch.key) ?? ch);
  }

  function removeChip(ch: Chip) {
    shown = pageSize;
    if (ch.from === 'manual' && ch.key !== 'spec' && ch.key !== 'text') {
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
    if (ch.key !== 'spec') manual = { ...manual, [ch.key]: undefined };
    prevParsed = parse(phrase);
  }
  let prevParsed: Parsed = { frags: {} };
  function onPhrase() {
    // The newest words win over a manual choice of the same filter.
    const next = parse(phrase);
    const m = { ...manual };
    for (const k of ['who', 'group', 'address', 'day'] as const) if (next[k] && next[k] !== prevParsed[k]) delete m[k];
    prevParsed = next;
    manual = m;
    shown = pageSize;
  }
  function setManual(k: 'who' | 'group' | 'address' | 'day', v: string) { manual = { ...manual, [k]: v }; shown = pageSize; }
  function resetAll() { phrase = ''; manual = {}; shown = pageSize; }
  function example(t: string) { phrase = t; manual = {}; prevParsed = parse(t); shown = pageSize; }

  const rub = (n: number) => (n === 0 ? 'бесплатно' : new Intl.NumberFormat('ru-RU').format(n) + ' ₽');
  const fmt = (n: number) => n.toLocaleString('ru-RU', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const plural = (n: number, one: string, few: string, many: string) => { const m10 = n % 10, m100 = n % 100; return m10 === 1 && m100 !== 11 ? one : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? few : many; };
  const yearsText = (since: number) => { const n = 2026 - since; return `${n} ${plural(n, 'год', 'года', 'лет')}`; };
  const slot = (d: CDoc, t: string) => `${d.href}?day=${encodeURIComponent(d.day)}&time=${encodeURIComponent(t)}#booking`;
  let summary = $derived(
    filtered.length === 0 ? 'Таких врачей не нашёл.'
      : `Нашёл ${filtered.length} ${plural(filtered.length, 'врача', 'врачей', 'врачей')}${chips.length ? '' : ' в клинике'}. Сначала те, у кого раньше свободно.`
  );

  onMount(() => {
    reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    filtersOpen = matchMedia('(min-width: 1024px)').matches;
    const p = new URLSearchParams(location.search);
    const q = p.get('q');
    if (q) { phrase = q; prevParsed = parse(q); }
    if (p.get('kids') === '1') manual = { ...manual, who: 'kids' };
    if (p.get('group')) manual = { ...manual, group: p.get('group')! };
  });
  const EXAMPLES = ['Детский ЛОР на сегодня', 'Стоматолог рядом с Горьковской', 'Гинеколог на Новой, завтра', 'Болит колено'];
</script>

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
        <span class="dk-understood__t">Помощник понял:</span>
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
        <span class="c-muted dk-understood__t">Я разберу фразу на фильтры: кому, какой врач, адрес и день.</span>
      {/if}
    </div>
    <p class="c-honest">В макете фраза разбирается по правилам. На сайте — ИИ-помощник клиники.</p>
  </div>

  <div class="dk-body">
    <details class="dk-filters" bind:open={filtersOpen}>
      <summary class="dk-filters__t">Уточнить вручную{#if manualCount}<span class="dk-filters__n">{manualCount}</span>{/if}</summary>
      <div class="dk-filters__in">
      <div class="dk-group">
        <span class="dk-label" id="dk-who">Кому</span>
        <div class="dk-seg" role="radiogroup" aria-labelledby="dk-who">
          {#each [['all', 'Всем'], ['adults', 'Взрослым'], ['kids', 'Детям']] as [v, l]}
            <button type="button" role="radio" aria-checked={who === v} onclick={() => setManual('who', v)}>{l}</button>
          {/each}
        </div>
      </div>
      <label class="dk-group">
        <span class="dk-label">Направление</span>
        <select value={group} onchange={(e) => setManual('group', (e.currentTarget as HTMLSelectElement).value)}>
          <option value="">Любое</option>
          {#each groups as g}<option value={g.id}>{g.title}</option>{/each}
        </select>
      </label>
      <label class="dk-group">
        <span class="dk-label">Адрес</span>
        <select value={address} onchange={(e) => setManual('address', (e.currentTarget as HTMLSelectElement).value)}>
          <option value="">Любой</option>
          {#each addresses as a}<option value={a.id}>{a.title}</option>{/each}
        </select>
      </label>
      <div class="dk-group">
        <span class="dk-label" id="dk-day">Свободный день</span>
        <div class="dk-days" role="radiogroup" aria-labelledby="dk-day">
          <button type="button" role="radio" aria-checked={day === ''} onclick={() => setManual('day', '')}>Любой</button>
          {#each days as d}<button type="button" role="radio" aria-checked={day === d} onclick={() => setManual('day', d)}>{d}</button>{/each}
        </div>
      </div>
      </div>
    </details>

    <div class="dk-results">
      <div class="c-says dk-answer">
        <span class="c-orb c-orb--s" aria-hidden="true"><span class="c-orb__glow"></span><span class="c-orb__core"></span></span>
        <p class="c-bubble dk-answer__b" role="status" aria-live="polite">{summary}{#if filtered.length}{' '}Время в макете условное.{/if}</p>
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
              <a class="dk-photo" href={d.href} tabindex="-1" aria-hidden="true">
                {#if d.photo}<img src={d.photo} alt="" loading="lazy" width="360" height="450" />{:else}<span class="c-initials">{d.initials}</span>{/if}
                <span class="dk-badge">{d.day}, {d.times[0]}</span>
              </a>
              <div class="dk-card__body">
                <h3 class="dk-name"><a href={d.href}>{d.name}</a></h3>
                <p class="dk-role">{d.role}</p>
                <p class="dk-facts">
                  {#if d.rating}<a class="dk-rating" href={`${reviewsUrl}?doctor=${d.id}`}><span class="c-star" aria-hidden="true">★</span> <b>{fmt(d.rating.avg)}</b><span class="c-sr"> из 5</span> <span class="dk-rating__c">{d.rating.count} {plural(d.rating.count, 'отзыв', 'отзыва', 'отзывов')}</span></a>{/if}
                  {#if d.since}<span>Опыт {yearsText(d.since)}</span>{/if}
                  {#if d.price != null}<span>{d.price === 0 ? 'Консультация' : 'Приём'} <b>{rub(d.price)}</b></span>{/if}
                </p>
                <div class="dk-slots" role="group" aria-label={`Свободное время: ${d.day.toLowerCase()}`}>
                  {#each d.times as t}<a class="dk-time" href={slot(d, t)} aria-label={`${d.day}, ${t}: записаться к врачу ${d.name}`}>{t}</a>{/each}
                </div>
              </div>
              <a class="dk-book" href={`${d.href}#booking`}>Другой день и время<span class="c-sr"> у врача {d.name}</span></a>
            </li>
          {/each}
        </ul>
        {#if filtered.length > shown}
          <button type="button" class="c-btn c-btn--line dk-more" onclick={() => (shown += pageSize)}>Показать ещё {Math.min(pageSize, filtered.length - shown)} из {filtered.length - shown}</button>
        {/if}
      {/if}
    </div>
  </div>
</div>

<style>
  .dk { display: grid; gap: clamp(24px, 3vw, 40px); }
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
  .dk-reset { min-height: 44px; padding: 0 10px; border: 0; background: none; color: var(--c-brand); font-weight: 600; text-decoration: underline; text-underline-offset: 0.2em; cursor: pointer; }

  .dk-body { display: grid; grid-template-columns: 280px minmax(0, 1fr); gap: clamp(20px, 3vw, 40px); align-items: start; }
  .dk-filters { position: sticky; top: calc(var(--c-header-h) + 20px); padding: 8px 22px; border-radius: var(--c-r-card); background: var(--c-surface); }
  .dk-filters[open] { padding-bottom: 22px; }
  .dk-filters__t { display: flex; align-items: center; gap: 10px; min-height: 48px; font-size: 1.125rem; font-weight: 600; letter-spacing: -0.01em; cursor: pointer; }
  .dk-filters__n { min-width: 26px; padding: 1px 8px; border-radius: 999px; background: var(--c-brand); color: #fff; font-size: 0.875rem; text-align: center; }
  .dk-filters__in { display: grid; gap: 20px; padding-top: 8px; }
  .dk-group { display: grid; gap: 8px; min-width: 0; }
  .dk-label { font-size: 0.875rem; font-weight: 600; }
  .dk-group select { width: 100%; min-height: 48px; padding: 0 40px 0 14px; border: 0; border-radius: var(--c-r-s); background: var(--c-bg); appearance: none; font-size: 1rem; text-overflow: ellipsis;
    background-image: linear-gradient(45deg, transparent 50%, currentColor 50%), linear-gradient(135deg, currentColor 50%, transparent 50%); background-position: calc(100% - 20px) 50%, calc(100% - 14px) 50%; background-size: 6px 6px; background-repeat: no-repeat; }
  .dk-seg { display: grid; grid-template-columns: repeat(3, 1fr); padding: 4px; gap: 4px; border-radius: 999px; background: var(--c-bg); }
  .dk-seg button, .dk-days button { min-height: 40px; padding: 0 10px; border: 0; border-radius: 999px; background: transparent; font-weight: 500; font-size: 0.9375rem; cursor: pointer; white-space: nowrap; transition: background-color 0.15s ease, color 0.15s ease; }
  .dk-days { display: flex; flex-wrap: wrap; gap: 6px; }
  .dk-days button { background: var(--c-bg); min-height: 44px; padding: 0 14px; }
  .dk-seg button[aria-checked='true'], .dk-days button[aria-checked='true'] { background: var(--c-brand); color: #fff; }

  .dk-results { display: grid; gap: 20px; min-width: 0; }
  .dk-answer__b { margin: 0; justify-self: start; font-size: 1.125rem; font-weight: 500; }
  .dk-answer { justify-items: start; }
  .dk-grid { list-style: none; display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 200px), 1fr)); gap: 28px 16px; }
  .dk-card { display: grid; grid-template-rows: auto 1fr auto; gap: 12px 0; min-width: 0; }
  .dk-card > .dk-book { margin-top: -10px; }
  .dk-photo { position: relative; display: block; aspect-ratio: 4 / 5; border-radius: 28px; overflow: hidden; background: var(--c-brand-soft); }
  .dk-photo img { width: 100%; height: 100%; object-fit: cover; object-position: 50% 15%; }
  .dk-badge { position: absolute; left: 10px; bottom: 10px; padding: 6px 12px; border-radius: 999px; background: rgba(255, 255, 255, 0.9); backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px); font-size: 0.875rem; font-weight: 600; }
  .dk-card__body { display: grid; gap: 6px; align-content: start; min-width: 0; }
  .dk-name { font-size: 1.125rem; line-height: 1.25; letter-spacing: -0.01em; }
  .dk-name a { color: var(--c-ink); text-decoration: none; }
  .dk-name a:hover { color: var(--c-brand); text-decoration: underline; }
  .dk-role { margin: 0; font-size: 0.9375rem; color: var(--c-muted); line-height: 1.35; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .dk-facts { display: flex; flex-wrap: wrap; gap: 2px 12px; margin: 0; font-size: 0.875rem; }
  .dk-rating { display: inline-flex; align-items: center; gap: 4px; min-height: 28px; color: var(--c-ink); text-decoration: none; }
  .dk-rating__c { color: var(--c-muted); text-decoration: underline; text-underline-offset: 0.2em; }
  .dk-slots { display: flex; gap: 6px; margin-top: 4px; }
  .dk-time { flex: 1 1 0; display: inline-grid; place-items: center; min-height: 44px; max-width: 88px; border-radius: 14px; background: var(--c-brand-soft); color: var(--c-brand); font-weight: 600; text-decoration: none; transition: background-color 0.15s ease, color 0.15s ease; }
  .dk-time:hover { background: var(--c-brand); color: #fff; }
  /* Time chips are the main action; this quiet link opens the full schedule. */
  .dk-book { display: inline-flex; align-items: center; justify-self: start; min-height: 44px; font-size: 0.9375rem; font-weight: 600; color: var(--c-brand); text-decoration: underline; text-decoration-color: color-mix(in srgb, var(--c-brand) 35%, transparent); text-underline-offset: 0.2em; }
  .dk-book:hover { text-decoration-color: currentColor; }
  .dk-book:focus-visible { outline: 3px solid var(--c-focus); outline-offset: 2px; border-radius: 6px; }
  .dk-more { justify-self: center; }
  .dk-empty { display: grid; gap: 12px; padding: 24px; border-radius: var(--c-r-card); background: var(--c-surface); }
  .dk-empty p { margin: 0; }
  .dk-empty ul { list-style: none; display: flex; flex-wrap: wrap; gap: 8px; }

  @media (max-width: 1023px) {
    .dk-body { grid-template-columns: minmax(0, 1fr); }
    .dk-filters { position: static; }
    .dk-filters__in { grid-template-columns: 1fr 1fr; }
  }
  @media (max-width: 640px) {
    .dk-ask { border-radius: 28px; padding: 16px; }
    .dk-ask__label { font-size: 1.1875rem; }
    .dk-field textarea { padding: 16px 52px 16px 16px; }
    .dk-filters { padding: 4px 16px; }
    .dk-filters[open] { padding-bottom: 16px; }
    .dk-filters__in { grid-template-columns: 1fr; }
    .dk-answer { grid-template-columns: minmax(0, 1fr); }
    .dk-answer :global(.c-orb) { display: none; }
    .dk-grid { grid-template-columns: 1fr 1fr; gap: 24px 12px; }
    .dk-photo { border-radius: 22px; }
    .dk-badge { font-size: 0.8125rem; padding: 4px 10px; left: 8px; bottom: 8px; }
    .dk-name { font-size: 1rem; }
    .dk-role { font-size: 0.875rem; }
    .dk-time { font-size: 0.9375rem; }
    .dk-rating { min-height: 44px; }
    .dk-slots { gap: 4px; }
  }
</style>
