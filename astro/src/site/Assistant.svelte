<script lang="ts">
  import { ORB_HTML } from './mascot';
  // The conversational assistant. Rule-based for now (complaint → specialist, plus the site search index);
  // on the real site the same interface talks to the clinic's AI assistant.
  import { onMount } from 'svelte';
  import { fly, fade } from 'svelte/transition';
  import { cubicOut } from 'svelte/easing';
  import type { AssistantData, CDoc } from './data';

  type Item = { k: 'svc' | 'doc' | 'dept' | 'price' | 'lab'; t: string; s?: string; h: string; p?: number | null };
  let {
    data,
    inputId = 'c-ask-input',
    compact = false,
    mini = false,
    hints = ['Болит голова', 'Ребёнку к ЛОРу', 'МРТ колена', 'Сдать анализ крови', 'Жданов'],
    headingId = '',
  }: { data: AssistantData; inputId?: string; compact?: boolean; mini?: boolean; hints?: string[]; headingId?: string } = $props();

  const PHONE = '+7 (831) 420-55-55';
  const norm = (s: string) => s.toLowerCase().replace(/ё/g, 'е');
  const rub = (n: number) => (n === 0 ? 'бесплатно' : new Intl.NumberFormat('ru-RU').format(n) + ' ₽');
  const fmt = (n: number) => n.toLocaleString('ru-RU', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const plural = (n: number, one: string, few: string, many: string) => { const m10 = n % 10, m100 = n % 100; return m10 === 1 && m100 !== 11 ? one : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? few : many; };
  const yearsText = (since: number) => { const n = 2026 - since; return `${n} ${plural(n, 'год', 'года', 'лет')}`; };
  const DAY_ORDER: Record<string, number> = { 'Сегодня': 0, 'Завтра': 1 };

  let q = $state('');
  let asked = $state('');
  let thinking = $state(false);
  let listening = $state(false);
  let typing = $state(false);
  let canListen = $state(false);
  let reduce = $state(false);
  let items: Item[] | null = $state(null);
  let picked = $state<{ id: string; time: string } | null>(null);
  let zonePick = $state('');
  let input: HTMLTextAreaElement;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let typingTimer: ReturnType<typeof setTimeout> | undefined;


  // ---------- understanding the question ----------
  const ZONE_RE: [RegExp, string][] = [
    [/голов|мозг|гипофиз|пазух/, 'head'], [/(^|\s)ше(я|и|ю|ей)|гортан/, 'neck'], [/позвон|спин|поясниц/, 'spine'],
    [/легк|грудн|бронх/, 'chest'], [/живот|печен|почк|брюшн/, 'abdomen'], [/таз/, 'pelvis'],
    [/колен|сустав|плеч|локт|бедр/, 'joints'], [/рук|ног|кост|мягких/, 'limbs'],
  ];
  const COMPLAINT = /бол|ноет|беспоко|кашел|кашля|температур|давлени|сып|зуд|отек|отёк|тошнот|изжог|одышк|круж|онемен|не могу|плохо|слабост|выделени|насморк|заложен|кровоточ|сердцебиен|колет|жжет/;
  const KIDS = /(^|\s)дет|ребен|малыш|(^|\s)сын|(^|\s)доч|подрост/;

  type Answer =
    | { kind: 'spec'; spec: AssistantData['specs'][number]; complaint: boolean; kids: boolean; docs: CDoc[]; total: number; from: number | null }
    | { kind: 'scan'; zone: string }
    | { kind: 'lab'; found: Item[] }
    | { kind: 'docs'; docs: CDoc[] }
    | { kind: 'search'; docs: Item[]; svc: Item[] }
    | { kind: 'loading' }
    | { kind: 'none' };

  function pickDocs(list: CDoc[], n = 3) {
    return list
      .toSorted((a, b) => Number(!!b.photo) - Number(!!a.photo) || (DAY_ORDER[a.day] ?? 2) - (DAY_ORDER[b.day] ?? 2) || (b.rating?.avg ?? 0) - (a.rating?.avg ?? 0))
      .slice(0, n);
  }

  function resolve(text: string, idx: Item[] | null): Answer | null {
    const t = norm(text).trim();
    if (t.length < 2) return null;
    const kids = KIDS.test(t);
    if (/мрт|(^|\s)кт(\s|$)|мскт|томограф/.test(t)) return { kind: 'scan', zone: ZONE_RE.find(([re]) => re.test(t))?.[1] ?? '' };
    if (/анализ|сдать кровь|(^|\s)кровь/.test(t)) return { kind: 'lab', found: idx ? search(t.replace(/сдать|анализы?/g, ' '), idx).filter((i) => i.k === 'lab').slice(0, 4) : [] };
    const tokens = t.split(/[^a-zа-я]+/).filter((w) => w.length >= 4);
    const byName = data.doctors.filter((d) => { const sur = norm(d.name.split(' ')[0]); return tokens.some((w) => sur.startsWith(w.slice(0, Math.max(4, w.length - 1)))); });
    if (byName.length && byName.length <= 6) return { kind: 'docs', docs: pickDocs(byName, 3) };
    const spec = data.specs.find((s) => new RegExp(s.re).test(t));
    if (spec) {
      let pool = data.doctors.filter((d) => norm(d.role).includes(spec.stem));
      if (kids && spec.id !== 'kids') { const k = pool.filter((d) => d.kids); if (k.length) pool = k; }
      if (!kids && spec.id !== 'kids') { const a = pool.filter((d) => !d.kids); if (a.length) pool = a; }
      const docs = pickDocs(pool);
      const prices = docs.map((d) => d.price).filter((p): p is number => p != null);
      return { kind: 'spec', spec, complaint: COMPLAINT.test(t), kids, docs, total: pool.length, from: prices.length ? Math.min(...prices) : null };
    }
    if (!idx) return { kind: 'loading' };
    const found = search(t, idx);
    const docs = found.filter((i) => i.k === 'doc').slice(0, 3);
    const svc = found.filter((i) => i.k !== 'doc').slice(0, 5);
    if (!docs.length && !svc.length) return { kind: 'none' };
    return { kind: 'search', docs, svc };
  }

  // Search over /search-index.json (same scoring idea as components/SmartSearch.svelte).
  const SYN: Record<string, string[]> = { узи: ['узи', 'ультразвук'], лор: ['лор', 'отоларинг', 'оторинолар'], зубы: ['зуб', 'стоматолог'], брекеты: ['брекет', 'ортодонт'], сердце: ['кардио', 'сердц', 'экг'], варикоз: ['варикоз', 'флебо', 'вен'] };
  const WEIGHT = { dept: 30, doc: 20, svc: 15, price: 10, lab: 10 } as const;
  let prepared: { item: Item; title: string; sub: string }[] = [];
  function search(raw: string, idx: Item[]) {
    if (!prepared.length) prepared = idx.map((item) => ({ item, title: ' ' + norm(item.t).replace(/[^a-zа-я0-9]+/g, ' '), sub: ' ' + norm(item.s ?? '').replace(/[^a-zа-я0-9]+/g, ' ') }));
    const stem = (w: string) => (w.length > 4 ? w.replace(/(ами|ями|ого|его|ому|ему|ой|ей|ом|ем|ам|ям|ах|ях|ов|ев|ых|их|ую|юю|ая|яя|ое|ее|а|я|ы|и|у|ю|е|о|ь)$/, '') : w);
    const tokens = norm(raw).split(/[^a-zа-я0-9]+/).filter((w) => w.length > 1).map((w) => (SYN[w] ? w : stem(w)));
    if (!tokens.length) return [];
    const scored: { item: Item; score: number }[] = [];
    for (const row of prepared) {
      let score = 0;
      let ok = true;
      for (const tok of tokens) {
        let best = 0;
        for (const a of SYN[tok] ?? [tok]) {
          if (row.title.startsWith(' ' + a)) best = Math.max(best, 6);
          else if (row.title.includes(' ' + a)) best = Math.max(best, 4);
          else if (row.sub.includes(' ' + a)) best = Math.max(best, 2);
          else if (a.length > 3 && row.title.includes(a)) best = Math.max(best, 1);
        }
        if (!best) { ok = false; break; }
        score += best;
      }
      if (ok) scored.push({ item: row.item, score: score * 10 + WEIGHT[row.item.k] - Math.min(row.title.length, 120) / 12 });
    }
    scored.sort((a, b) => b.score - a.score);
    const seen = new Set<string>();
    return scored.map((s) => s.item).filter((it) => { const key = it.k + norm(it.t); if (seen.has(key)) return false; seen.add(key); return true; });
  }

  let answer = $derived(resolve(asked, items));
  // The mascot's face follows the conversation: pleased when it found something, sympathetic
  // when the visitor describes a complaint, a little sorry when nothing matched.
  let mood = $derived(
    !answer ? 'idle'
      : answer.kind === 'none' ? 'sorry'
      : answer.kind === 'loading' ? 'thinking'
      : answer.kind === 'spec' && answer.complaint ? 'care'
      : 'point'
  );
  let botState = $derived(thinking ? 'thinking' : asked.trim().length >= 2 ? mood : 'idle');
  let orbState = $derived(listening ? 'listening' : thinking ? 'thinking' : typing ? 'typing' : 'idle');
  // The big hero mascot lives outside the widget. It mirrors the field, and after an answer shows the
  // same feeling (cheering instead of pointing, since the answer isn't beside it).
  let heroState = $derived(orbState !== 'idle' || botState === 'idle' ? orbState : botState === 'point' ? 'happy' : botState);
  $effect(() => { const s = heroState; if (!compact || mini) document.querySelectorAll('[data-orb-sync]').forEach((el) => el.setAttribute('data-state', s)); });
  let zone = $derived(answer?.kind === 'scan' ? data.zones.find((z) => z.id === (zonePick || answer.zone)) ?? null : null);
  let status = $derived(
    !answer || thinking ? '' :
    answer.kind === 'spec' ? `${answer.complaint ? `С этим обычно начинают с ${answer.spec.gen}.` : `${answer.spec.nom}.`} Подобрано врачей: ${answer.docs.length}.` :
    answer.kind === 'scan' ? (zone ? `МРТ и КТ: ${zone.title.toLowerCase()}. Показаны цены.` : 'Выберите, что хотите обследовать.') :
    answer.kind === 'lab' ? 'Показаны популярные анализы и цены.' :
    answer.kind === 'docs' ? `Нашёл врачей: ${answer.docs.length}.` :
    answer.kind === 'search' ? `Нашёл: ${answer.docs.length + answer.svc.length}.` :
    answer.kind === 'none' ? 'Ничего не нашёл.' : ''
  );

  async function load() {
    if (items) return;
    try { const r = await fetch(data.indexUrl); if (r.ok) items = await r.json(); } catch { /* the answer falls back to rules and the phone */ }
  }

  function commit(text: string) {
    clearTimeout(timer);
    if (norm(text).trim() === norm(asked).trim()) return;
    picked = null;
    zonePick = '';
    asked = text;
    if (!text.trim() || reduce) { thinking = false; return; }
    thinking = true;
    setTimeout(() => (thinking = false), 520);
  }
  function onInput() {
    load();
    typing = true;
    clearTimeout(typingTimer);
    typingTimer = setTimeout(() => (typing = false), 700);
    clearTimeout(timer);
    timer = setTimeout(() => commit(q), 450);
  }
  // Labi's small search on a phone: once a question is sent (typed, spoken or a hint), the keyboard goes away
  // and the card scrolls to the answer, so it is not hidden behind the keyboard.
  let thread = $state<HTMLElement>();
  const phoneMini = () => mini && matchMedia('(max-width: 760px)').matches;
  function settle() {
    if (!phoneMini()) { input?.focus({ preventScroll: true }); return; }
    input?.blur();
    setTimeout(() => {
      const box = thread?.closest<HTMLElement>('.c-labi__panel');
      if (box && thread) box.scrollTo({ top: Math.max(0, box.scrollTop + thread.getBoundingClientRect().top - box.getBoundingClientRect().top - 12), behavior: reduce ? 'auto' : 'smooth' });
    }, 680);
  }
  function onSubmit(e: SubmitEvent) { e.preventDefault(); load(); commit(q); if (phoneMini()) settle(); }
  function ask(text: string) { q = text; load(); commit(text); settle(); }

  let recog: any = null;
  function listen() {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) return;
    if (listening) { recog?.stop(); return; }
    recog = new SR();
    recog.lang = 'ru-RU';
    recog.interimResults = true;
    recog.onresult = (e: any) => { q = Array.from(e.results).map((r: any) => r[0].transcript).join(' '); onInput(); };
    recog.onend = () => { listening = false; commit(q); settle(); };
    recog.onerror = () => { listening = false; };
    load();
    listening = true;
    recog.start();
  }

  const bookHref = (d: CDoc, time?: string) => `${d.href}${time ? `?day=${encodeURIComponent(d.day)}&time=${encodeURIComponent(time)}` : ''}#booking`;
  const tIn = (i = 0) => ({ y: 14, duration: reduce ? 0 : 320, delay: reduce ? 0 : 60 * i, easing: cubicOut });

  onMount(() => {
    reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    canListen = !!((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);
    const ext = (e: Event) => { const t = (e as CustomEvent<string>).detail; if (t) ask(t); };
    // The home hero's hint buttons speak to the big assistant only, not to Labi's small one.
    if (mini) return;
    window.addEventListener('c-ask', ext);
    return () => window.removeEventListener('c-ask', ext);
  });
</script>

<!-- mini: the corner Labi on inner pages. Labi herself is the face, so the widget drops its own orbs. -->
<div class="as" class:as--compact={compact} class:as--mini={mini}>
  <form class="as-form" onsubmit={onSubmit} role="search" aria-label="Помощник клиники">
    <label class="c-sr" for={inputId}>Опишите, что беспокоит, или кого ищете</label>
    <div class="as-field" class:is-live={typing || listening}>
      <span class="c-orb c-orb--s as-field__orb" data-state={orbState} aria-hidden="true">{@html ORB_HTML}</span>
      <textarea
        bind:this={input}
        id={inputId}
        rows="1"
        autocomplete="off"
        enterkeyhint="send"
        placeholder="Опишите, что беспокоит, или кого ищете"
        aria-describedby={`${inputId}-note`}
        bind:value={q}
        oninput={onInput}
        onfocus={load}
        onkeydown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); load(); commit(q); if (phoneMini()) settle(); } }}
      ></textarea>
      {#if canListen}
        <button type="button" class="as-mic" class:is-on={listening} aria-pressed={listening} aria-label={listening ? 'Остановить голосовой ввод' : 'Сказать голосом'} onclick={listen}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" fill="none" stroke="currentColor" stroke-width="2" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" /></svg>
        </button>
      {/if}
      <button type="submit" class="as-send" aria-label="Спросить">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h13M12.5 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" /></svg>
      </button>
    </div>
  </form>

  <div class="as-hints">
    <span class="as-hints__label">Например:</span>
    {#each hints as h}<button type="button" class="c-chip as-hint" onclick={() => ask(h)}>{h}</button>{/each}
  </div>
  <p class="c-honest as-note" id={`${inputId}-note`}>В макете ответы по правилам. На сайте — ИИ-помощник клиники.</p>

  <p class="c-sr" role="status" aria-live="polite">{status}</p>

  {#if asked.trim().length >= 2}
    <div class="as-thread" bind:this={thread}>
      {#key asked}
        <p class="as-you c-bubble c-bubble--you" in:fly={tIn()}>{asked}</p>
      {/key}
      <div class="c-says as-bot">
        <span class="c-orb c-orb--s" data-state={botState} aria-hidden="true">{@html ORB_HTML}</span>
        {#if thinking}
          <div class="c-bubble as-dots" aria-hidden="true" in:fade={{ duration: 120 }}><span></span><span></span><span></span></div>
        {:else if answer}
          {#key asked + answer.kind}
          <div class="as-answer" in:fly={tIn()}>
            {#if answer.kind === 'spec'}
              <div class="c-bubble as-say">
                <p class="as-say__t">
                  {#if answer.complaint}С этим обычно начинают с {answer.spec.gen}.{:else if answer.kids && answer.spec.id !== 'kids'}Детский приём: {answer.spec.nom.toLowerCase()}.{:else}{answer.spec.nom}: вот у кого есть время.{/if}
                  {#if answer.docs.length} Вот {answer.docs.length === 1 ? 'врач' : `${answer.docs.length} ${plural(answer.docs.length, 'врач', 'врача', 'врачей')}`} с ближайшим временем.{/if}
                </p>
                {#if answer.complaint}<p class="as-say__s">Это подсказка, а не диагноз. Врач уточнит причину на приёме.</p>{/if}
              </div>
              {@render docsList(answer.docs)}
              <div class="as-more">
                {#if answer.from}<p class="as-fact"><span>Первичный приём</span><b class="c-num">от {rub(answer.from)}</b></p>{/if}
                {#if answer.spec.related.length}
                  <div class="as-rel">
                    <p class="as-rel__t">Что может понадобиться</p>
                    <ul>
                      {#each answer.spec.related as r}<li><span>{r.name}{#if r.kind === 'lab'}<span class="as-rel__k">анализ</span>{/if}</span><b class="c-num">{rub(r.price)}</b></li>{/each}
                    </ul>
                  </div>
                {/if}
                <a class="c-btn c-btn--line" href={`${data.doctorsUrl}?q=${encodeURIComponent(answer.spec.stem)}${answer.kids ? '&kids=1' : ''}`}>Все врачи этого профиля: {answer.total}</a>
              </div>
            {:else if answer.kind === 'scan'}
              <div class="c-bubble as-say">
                <p class="as-say__t">{zone ? `МРТ и КТ: ${zone.title.toLowerCase()}. Вот цены и что лучше видно.` : 'Подберу исследование. Что хотите обследовать?'}</p>
              </div>
              <div class="as-zones" role="group" aria-label="Область исследования">
                {#each data.zones as z}<button type="button" class="c-chip" aria-pressed={zone?.id === z.id} onclick={() => (zonePick = z.id)}>{z.title}</button>{/each}
              </div>
              {#if zone}
                <div class="as-scan">
                  {#each [['mri', 'МРТ', zone.mriWhen], ['ct', 'КТ', zone.ctWhen]] as [k, t, when]}
                    {@const list = zone[k as 'mri' | 'ct']}
                    <section class="as-scan__col" aria-label={t}>
                      <h3>{t}</h3>
                      {#if list.length}
                        <p class="as-scan__when">{when}</p>
                        <ul>{#each list.slice(0, 3) as s}<li><span>{s.name}</span><b class="c-num">{rub(s.price)}</b></li>{/each}</ul>
                      {:else}
                        <p class="as-scan__when">Для этой области делаем только {k === 'mri' ? 'КТ' : 'МРТ'}.</p>
                      {/if}
                    </section>
                  {/each}
                </div>
              {/if}
              <div class="as-more as-more--row">
                <a class="c-btn c-btn--primary" href={data.scanUrl}>Выбрать на схеме тела</a>
                <a class="c-btn c-btn--line" href={`tel:+78314205555`}>Записаться по телефону</a>
              </div>
            {:else if answer.kind === 'lab'}
              <div class="c-bubble as-say"><p class="as-say__t">Анализы сдают в лаборатории клиники. Вот популярные и их цены.</p></div>
              <div class="as-rel as-rel--card">
                <ul>
                  {#each [...answer.found.map((f) => ({ name: f.t, price: f.p ?? null })), ...data.labs].slice(0, 6) as l}<li><span>{l.name}</span>{#if l.price != null}<b class="c-num">{rub(l.price)}</b>{/if}</li>{/each}
                </ul>
              </div>
              <div class="as-more as-more--row"><a class="c-btn c-btn--primary" href={data.labsUrl}>Все анализы и цены</a></div>
            {:else if answer.kind === 'docs'}
              <div class="c-bubble as-say"><p class="as-say__t">{answer.docs.length === 1 ? 'Нашёл врача. Вот ближайшее время.' : 'Нашёл врачей с такой фамилией.'}</p></div>
              {@render docsList(answer.docs)}
            {:else if answer.kind === 'search'}
              <div class="c-bubble as-say"><p class="as-say__t">Вот что нашлось на сайте клиники.</p></div>
              <ul class="as-found">
                {#each answer.svc as it}<li><a href={it.h}><span class="as-found__t">{it.t}</span>{#if it.s}<span class="as-found__s">{it.s}</span>{/if}</a>{#if it.p != null}<b class="c-num">{rub(it.p)}</b>{/if}</li>{/each}
                {#each answer.docs as it}<li><a href={it.h}><span class="as-found__t">{it.t}</span>{#if it.s}<span class="as-found__s">{it.s}</span>{/if}</a><a class="as-found__book" href={`${it.h}#booking`}>Записаться<span class="c-sr"> к врачу {it.t}</span></a></li>{/each}
              </ul>
            {:else if answer.kind === 'loading'}
              <div class="c-bubble as-say"><p class="as-say__t">Ищу по сайту клиники…</p></div>
            {:else}
              <div class="c-bubble as-say">
                <p class="as-say__t">Не нашёл ответа. Опишите иначе, например «болит спина», или позвоните: <a href="tel:+78314205555">{PHONE}</a>.</p>
              </div>
            {/if}
          </div>
          {/key}
        {/if}
      </div>
    </div>
  {/if}
</div>

{#snippet docsList(docs: CDoc[])}
  {#if docs.length}
    <ul class="as-docs">
      {#each docs as d, i (d.id)}
        <li class="as-doc" in:fly={tIn(i + 1)}>
          <a class="as-doc__photo" href={d.href} tabindex="-1" aria-hidden="true">
            {#if d.photo}<img src={d.photo} alt="" width="200" height="250" loading="lazy" />{:else}<span class="c-initials">{d.initials}</span>{/if}
          </a>
          <div class="as-doc__main">
            <h3 class="as-doc__name"><a href={d.href}>{d.name}</a></h3>
            <p class="as-doc__role">{d.role}</p>
            <p class="as-doc__facts">
              {#if d.rating}<span><span class="c-star" aria-hidden="true">★</span> <b class="c-num">{fmt(d.rating.avg)}</b><span class="c-sr"> из 5</span>, {d.rating.count} {plural(d.rating.count, 'отзыв', 'отзыва', 'отзывов')}</span>{/if}
              {#if d.since}<span>Опыт {yearsText(d.since)}</span>{/if}
              {#if d.price != null}<span>{d.price === 0 ? 'Консультация' : 'Приём'} <b class="c-num">{rub(d.price)}</b></span>{/if}
            </p>
          </div>
          <div class="as-doc__slots" role="group" aria-label={`Свободное время, ${d.day.toLowerCase()}`}>
            <span class="as-doc__day">{d.day}</span>
            {#each d.times as t}
              <button type="button" class="as-time" aria-pressed={picked?.id === d.id && picked.time === t} onclick={() => (picked = { id: d.id, time: t })}>{t}</button>
            {/each}
          </div>
          {#if picked?.id === d.id}
            <div class="as-doc__confirm" in:fly={tIn()}>
              <p>{d.day}, {picked.time}. Осталось указать имя и телефон.</p>
              <a class="c-btn c-btn--primary" href={bookHref(d, picked.time)}>Записаться на {picked.time}</a>
            </div>
          {:else}
            <a class="c-btn c-btn--soft as-doc__book" href={bookHref(d)}>Записаться<span class="c-sr"> к врачу {d.name}</span></a>
          {/if}
        </li>
      {/each}
    </ul>
    <p class="as-demo">Время в макете условное.</p>
  {:else}
    <div class="c-bubble as-say"><p class="as-say__t">Сейчас не вижу свободного времени у таких врачей. Позвоните: <a href="tel:+78314205555">{PHONE}</a>, администратор подберёт.</p></div>
  {/if}
{/snippet}

<style>
  .as { display: grid; gap: 14px; min-width: 0; }
  .as-form { margin: 0; }
  .as-field {
    position: relative; display: flex; align-items: center; gap: 8px; min-height: 84px; padding: 0 12px 0 18px; border-radius: var(--c-r-field);
    background: var(--c-surface); box-shadow: inset 0 0 0 2px var(--c-line), 0 30px 60px -40px rgba(0, 26, 139, 0.55); transition: box-shadow 0.25s ease;
  }
  .as-field:focus-within, .as-field.is-live { box-shadow: inset 0 0 0 2px var(--c-brand), 0 0 0 6px rgba(0, 26, 139, 0.1), 0 30px 60px -40px rgba(0, 26, 139, 0.55); }
  .as-field__orb { --orb: 40px; }
  .as-field textarea {
    flex: 1; min-width: 0; min-height: 1.4em; max-height: 6em; padding: 26px 8px; border: 0; background: transparent; resize: none; field-sizing: content; line-height: 1.3; font-size: clamp(1.0625rem, 0.9rem + 0.6vw, 1.375rem); font-weight: 500; color: var(--c-ink);
  }
  .as-field textarea::placeholder { color: var(--c-muted); opacity: 1; }
  .as-field textarea:focus-visible { outline: none; }
  .as-mic, .as-send { flex: none; display: grid; place-items: center; width: 56px; height: 56px; border: 0; border-radius: 50%; cursor: pointer; transition: background-color 0.15s ease, color 0.15s ease, transform 0.18s var(--c-ease); }
  .as-mic { background: var(--c-brand-soft); color: var(--c-brand); }
  .as-mic:hover { background: var(--c-brand-soft-2); }
  .as-mic.is-on { background: var(--c-accent); color: #fff; }
  .as-send { background: var(--c-brand); color: #fff; }
  .as-send:hover { background: var(--c-brand-hover); }
  .as-send:active, .as-mic:active { transform: scale(0.94); }
  .as-mic svg, .as-send svg { width: 24px; height: 24px; }
  .as-hints { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
  .as-hints__label { color: var(--c-muted); font-size: 0.9375rem; margin-right: 2px; }
  .as-note { margin-top: 2px; }

  .as-thread { display: grid; gap: 14px; margin-top: 18px; }
  .as-you { justify-self: end; max-width: min(80%, 520px); margin: 0; font-size: 1.125rem; font-weight: 500; overflow-wrap: anywhere; }
  .as-bot { align-items: start; }
  .as-bot > .c-orb { margin-top: 6px; }
  .as-answer { display: grid; gap: 14px; min-width: 0; }
  .as-say { justify-self: start; max-width: 680px; }
  .as-say p { margin: 0; }
  .as-say__t { font-size: clamp(1.125rem, 1rem + 0.45vw, 1.375rem); font-weight: 500; line-height: 1.35; letter-spacing: -0.01em; }
  .as-say__s { margin-top: 6px !important; color: var(--c-muted); font-size: 0.9375rem; }
  .as-dots { display: inline-flex; gap: 6px; padding: 20px 22px; justify-self: start; }
  .as-dots span { width: 8px; height: 8px; border-radius: 50%; background: var(--c-line-strong); }
  @media (prefers-reduced-motion: no-preference) {
    .as-dots span { animation: as-dot 0.9s ease-in-out infinite; }
    .as-dots span:nth-child(2) { animation-delay: 0.12s; }
    .as-dots span:nth-child(3) { animation-delay: 0.24s; }
  }
  @keyframes as-dot { 40% { transform: translateY(-4px); background: var(--c-brand); } }

  .as-docs { list-style: none; display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 250px), 1fr)); gap: 12px; }
  .as-doc { display: grid; grid-template-columns: 72px minmax(0, 1fr); grid-template-rows: auto 1fr auto; gap: 12px 14px; padding: 14px; border-radius: var(--c-r-card); background: var(--c-surface); box-shadow: 0 18px 40px -32px rgba(16, 22, 63, 0.5); }
  .as-doc__photo { display: block; width: 72px; height: 88px; border-radius: 18px; overflow: hidden; background: var(--c-brand-soft); }
  .as-doc__photo img { width: 100%; height: 100%; object-fit: cover; object-position: 50% 15%; }
  .as-doc__photo :global(.c-initials) { font-size: 1.25rem; }
  .as-doc__main { min-width: 0; display: grid; gap: 4px; align-content: start; }
  .as-doc__name { font-size: 1.0625rem; line-height: 1.25; letter-spacing: -0.01em; }
  .as-doc__name a { color: var(--c-ink); text-decoration: none; }
  .as-doc__name a:hover { color: var(--c-brand); text-decoration: underline; }
  .as-doc__role { margin: 0; font-size: 0.875rem; color: var(--c-muted); line-height: 1.35; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .as-doc__facts { display: flex; flex-wrap: wrap; gap: 2px 12px; margin: 2px 0 0; font-size: 0.875rem; }
  .as-doc__slots { grid-column: 1 / -1; display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
  .as-doc__day { font-size: 0.875rem; font-weight: 600; margin-right: 4px; }
  .as-time { min-height: 44px; min-width: 64px; padding: 0 12px; border: 0; border-radius: 14px; background: var(--c-brand-soft); color: var(--c-brand); font-weight: 600; cursor: pointer; transition: background-color 0.15s ease, color 0.15s ease; }
  .as-time:hover { background: var(--c-brand-soft-2); }
  .as-time[aria-pressed='true'] { background: var(--c-brand); color: #fff; }
  .as-doc__book { grid-column: 1 / -1; }
  .as-doc__confirm { grid-column: 1 / -1; display: grid; gap: 8px; padding: 12px; border-radius: 18px; background: var(--c-user); }
  .as-doc__confirm p { margin: 0; font-size: 0.9375rem; font-weight: 500; }
  .as-demo { margin: -4px 0 0; font-size: 0.8125rem; color: var(--c-muted); }

  .as-more { display: grid; gap: 12px; justify-items: start; }
  .as-more--row { display: flex; flex-wrap: wrap; gap: 10px; }
  .as-fact { display: flex; gap: 10px; align-items: baseline; margin: 0; }
  .as-fact span { color: var(--c-muted); }
  .as-fact b { font-size: 1.25rem; }
  .as-rel { width: 100%; max-width: 640px; }
  .as-rel__t { margin: 0 0 4px; font-weight: 600; }
  .as-rel ul { list-style: none; }
  .as-rel li { display: flex; justify-content: space-between; gap: 16px; padding: 10px 0; border-bottom: 1px dashed var(--c-line-strong); font-size: 0.9375rem; }
  .as-rel li b { white-space: nowrap; }
  .as-rel__k { margin-left: 8px; padding: 1px 8px; border-radius: 999px; background: var(--c-brand-soft); color: var(--c-brand); font-size: 0.75rem; font-weight: 600; }
  .as-rel--card { padding: 8px 20px; border-radius: var(--c-r-card); background: var(--c-surface); }
  .as-rel--card li:last-child { border-bottom: 0; }

  .as-zones { display: flex; flex-wrap: wrap; gap: 8px; }
  .as-scan { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
  .as-scan__col { padding: 18px 20px; border-radius: var(--c-r-card); background: var(--c-surface); }
  .as-scan__col h3 { font-size: 1.375rem; margin-bottom: 6px; }
  .as-scan__when { margin: 0 0 8px; font-size: 0.9375rem; color: var(--c-muted); }
  .as-scan__col ul { list-style: none; }
  .as-scan__col li { display: flex; justify-content: space-between; gap: 12px; padding: 8px 0; border-top: 1px solid var(--c-line); font-size: 0.9375rem; }
  .as-scan__col b { white-space: nowrap; }

  .as-found { list-style: none; display: grid; gap: 2px; padding: 6px; border-radius: var(--c-r-card); background: var(--c-surface); max-width: 720px; }
  .as-found li { display: flex; align-items: center; gap: 12px; padding: 4px 10px; }
  .as-found li > a:first-child { flex: 1; min-width: 0; display: grid; min-height: 48px; align-content: center; color: var(--c-ink); text-decoration: none; }
  .as-found li > a:first-child:hover .as-found__t { text-decoration: underline; }
  .as-found__t { font-weight: 500; line-height: 1.3; }
  .as-found__s { font-size: 0.875rem; color: var(--c-muted); }
  .as-found b { white-space: nowrap; }
  .as-found__book { font-weight: 600; white-space: nowrap; min-height: 44px; display: inline-flex; align-items: center; }

  .as--compact .as-field { min-height: 68px; }
  .as--compact .as-field textarea { padding-block: 20px; font-size: 1.0625rem; }
  .as--compact .as-mic, .as--compact .as-send { width: 48px; height: 48px; }

  .as--mini { gap: 10px; }
  .as--mini .as-field { min-height: 56px; padding: 0 6px 0 16px; border-radius: 20px; }
  .as--mini .as-field textarea { padding: 16px 2px; font-size: 1rem; }
  .as--mini .as-field__orb, .as--mini .as-bot > .c-orb, .as--mini .as-hints__label { display: none; }
  .as--mini .as-mic, .as--mini .as-send { width: 44px; height: 44px; }
  .as--mini .as-hints { flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; gap: 6px; margin-inline: -18px; padding-inline: 18px; mask-image: linear-gradient(to right, transparent, #000 18px, #000 calc(100% - 28px), transparent); }
  .as--mini .as-hints::-webkit-scrollbar { display: none; }
  .as--mini .as-hint { flex: none; min-height: 40px; padding: 0 14px; font-size: 0.875rem; }
  .as--mini .as-note { font-size: 0.75rem; }
  .as--mini .as-thread { margin-top: 4px; }
  .as--mini .as-bot { grid-template-columns: minmax(0, 1fr); }
  .as--mini .as-scan { grid-template-columns: 1fr; }
  .as--mini .as-you { max-width: 88%; }

  @media (max-width: 640px) {
    .as-field { min-height: 68px; padding: 0 8px 0 12px; gap: 6px; border-radius: 24px; }
        .as-field textarea { padding: 18px 4px; font-size: 1.0625rem; }
    .as-field__orb { display: none; }
    .as-mic, .as-send { width: 48px; height: 48px; }
    .as-hint { min-height: 44px; padding: 0 14px; }
    .as-bot { grid-template-columns: minmax(0, 1fr); }
    .as-bot > .c-orb { display: none; }
    .as-scan { grid-template-columns: 1fr; }
    .as-you { max-width: 88%; }
  }
</style>
